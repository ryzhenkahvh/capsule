#!/usr/bin/env node
// Builds the visual-search catalog used by /api/search.
//
//   node tools/build-catalog.mjs                      # open Livostyle catalog (MIT), ~2.8k items
//   node tools/build-catalog.mjs --limit 200          # quick test run
//   node tools/build-catalog.mjs --source file:my.json  # add your own items (repeatable)
//
// Output: data/catalog.json (items) + data/catalog.vectors.bin (CLIP vectors, Float32, count * 512).
// Downloads are cached in .cache/catalog-src, so a second run only re-embeds.
import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parquetReadObjects } from 'hyparquet';
import { embedImages, decodeImage, MODEL_ID, EMBED_DIM } from '../server/search/clip.js';
import { categoryOf } from '../server/search/taxonomy.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(ROOT, '.cache', 'catalog-src');
const OUT = path.join(ROOT, 'data');
const LIVOSTYLE = {
  name: 'livostyle',
  license: 'MIT',
  url: 'https://huggingface.co/datasets/arturayupov/womens-fashion-catalog',
  base: 'https://huggingface.co/datasets/arturayupov/womens-fashion-catalog/resolve/main',
};
const USER_AGENT = 'capsule-catalog-builder/1.0 (+https://capsule.by)';
const BATCH = 16;
const DOWNLOAD_CONCURRENCY = 12;

const args = process.argv.slice(2);
const limit = Number(args[args.indexOf('--limit') + 1]) || Infinity;
const sources = args.map((arg, i) => (arg === '--source' ? args[i + 1] : null)).filter(Boolean);
if (!sources.length) sources.push('livostyle');

const plain = html => String(html || '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const titleCase = value => value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();

async function readParquet(name) {
  const file = path.join(CACHE, `${name}.parquet`);
  if (!existsSync(file)) {
    console.log(`  downloading ${name}.parquet`);
    const response = await fetch(`${LIVOSTYLE.base}/${name}.parquet`, { headers: { 'User-Agent': USER_AGENT } });
    if (!response.ok) throw new Error(`${name}.parquet: HTTP ${response.status}`);
    await fs.writeFile(file, Buffer.from(await response.arrayBuffer()));
  }
  const buffer = await fs.readFile(file);
  return parquetReadObjects({ file: buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) });
}

// The open Livostyle catalog: real products, prices and photos of a US women's fashion store.
async function loadLivostyle() {
  const [products, variants] = await Promise.all([readParquet('products'), readParquet('variants')]);
  const colorsByProduct = new Map();
  for (const variant of variants) {
    const color = String(variant.color || '').trim();
    if (!color) continue;
    const key = String(variant.product_id);
    if (!colorsByProduct.has(key)) colorsByProduct.set(key, new Set());
    colorsByProduct.get(key).add(titleCase(color));
  }
  const skipTag = /^(issues|ship from|weeboo|yup knit)/i;
  return products.filter(product => product.featured_image_url).map(product => {
    const tags = String(product.tags || '').split('|').map(tag => tag.trim()).filter(tag => tag && !skipTag.test(tag)).slice(0, 10);
    const image = new URL(product.featured_image_url);
    image.searchParams.set('width', '384');
    return {
      id: `ls-${product.id}`,
      title: product.title,
      url: product.url,
      image: image.href,
      store: 'Livostyle',
      type: product.product_type,
      category: categoryOf(product.product_type),
      tags,
      colors: [...(colorsByProduct.get(String(product.id)) || [])].slice(0, 6),
      price: Number(product.price_min_usd),
      priceMax: Number(product.price_max_usd),
      currency: 'USD',
      rating: product.review_rating ? Number(product.review_rating) : null,
      reviews: Number(product.review_count || 0),
      inStock: Boolean(product.in_stock_any),
      description: plain(product.description).slice(0, 700),
    };
  });
}

// Your own items: [{ id, title, url, image, price, currency, category | type, store, tags, colors, description }]
async function loadFile(file) {
  const rows = JSON.parse(await fs.readFile(path.resolve(file), 'utf8'));
  if (!Array.isArray(rows)) throw new Error(`${file}: expected a JSON array of items`);
  return rows.map(row => ({
    id: String(row.id),
    title: String(row.title || ''),
    url: row.url || null,
    image: row.image,
    store: row.store || 'Магазин',
    type: row.type || row.category || '',
    category: row.category && !row.type ? row.category : categoryOf(row.type || row.category),
    tags: Array.isArray(row.tags) ? row.tags.slice(0, 10) : [],
    colors: Array.isArray(row.colors) ? row.colors.slice(0, 6) : [],
    price: row.price == null ? null : Number(row.price),
    priceMax: row.priceMax == null ? null : Number(row.priceMax),
    currency: row.currency || 'BYN',
    rating: row.rating ?? null,
    reviews: row.reviews ?? 0,
    inStock: row.inStock !== false,
    description: plain(row.description).slice(0, 700),
  }));
}

async function fetchImage(item) {
  const file = path.join(CACHE, 'images', `${item.id}.img`);
  if (existsSync(file)) return file;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await fetch(item.image, { headers: { 'User-Agent': USER_AGENT }, signal: AbortSignal.timeout(30_000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      if (bytes.length < 512) throw new Error('empty image');
      await fs.writeFile(file, bytes);
      return file;
    } catch (error) {
      if (attempt === 3) { console.warn(`  skipped ${item.id}: ${error.message}`); return null; }
      await new Promise(resolve => setTimeout(resolve, attempt * 1000));
    }
  }
}

async function mapPool(items, concurrency, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  await Promise.all(Array.from({ length: concurrency }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index], index);
    }
  }));
  return results;
}

await fs.mkdir(path.join(CACHE, 'images'), { recursive: true });
await fs.mkdir(OUT, { recursive: true });

console.log(`Catalog sources: ${sources.join(', ')}`);
const byId = new Map();
for (const source of sources) {
  const items = source === 'livostyle' ? await loadLivostyle() : await loadFile(source.slice('file:'.length));
  for (const item of items) byId.set(item.id, item);
  console.log(`  ${source}: ${items.length} items`);
}
let items = [...byId.values()].slice(0, limit);
console.log(`Downloading ${items.length} photos…`);
const files = await mapPool(items, DOWNLOAD_CONCURRENCY, fetchImage);
const ready = items.map((item, index) => ({ item, file: files[index] })).filter(entry => entry.file);
console.log(`  ${ready.length} photos ready, embedding with ${MODEL_ID}…`);

const vectors = new Float32Array(ready.length * EMBED_DIM);
const started = Date.now();
for (let start = 0; start < ready.length; start += BATCH) {
  const batch = ready.slice(start, start + BATCH);
  const images = [];
  for (const entry of batch) {
    try { images.push(await decodeImage(await fs.readFile(entry.file), 'image/jpeg')); } catch { images.push(null); }
  }
  const valid = images.map((image, index) => ({ image, index })).filter(entry => entry.image);
  const embedded = await embedImages(valid.map(entry => entry.image));
  valid.forEach((entry, position) => vectors.set(embedded[position], (start + entry.index) * EMBED_DIM));
  if ((start / BATCH) % 10 === 0 || start + BATCH >= ready.length) {
    const done = Math.min(start + BATCH, ready.length);
    const rate = done / ((Date.now() - started) / 1000);
    console.log(`  ${done}/${ready.length} (${rate.toFixed(1)} img/s)`);
  }
}

// Drop photos that could not be decoded: their vector row would be all zeros.
const kept = [];
const keptVectors = [];
ready.forEach((entry, index) => {
  const row = vectors.subarray(index * EMBED_DIM, (index + 1) * EMBED_DIM);
  if (row.some(value => value !== 0)) { kept.push(entry.item); keptVectors.push(...row); }
});
const catalog = {
  version: 1,
  builtAt: new Date().toISOString(),
  model: MODEL_ID,
  dim: EMBED_DIM,
  count: kept.length,
  sources: sources.map(source => (source === 'livostyle' ? { name: LIVOSTYLE.name, license: LIVOSTYLE.license, url: LIVOSTYLE.url } : { name: source })),
  items: kept,
};
await fs.writeFile(path.join(OUT, 'catalog.json'), JSON.stringify(catalog));
await fs.writeFile(path.join(OUT, 'catalog.vectors.bin'), Buffer.from(new Float32Array(keptVectors).buffer));
console.log(`Done: ${kept.length} items -> data/catalog.json, data/catalog.vectors.bin (${(keptVectors.length * 4 / 1e6).toFixed(1)} MB)`);
