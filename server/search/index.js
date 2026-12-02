import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { embedImage, dot, MODEL_ID, EMBED_DIM } from './clip.js';
import { CATEGORY_BY_KEY } from './taxonomy.js';
import { AUDIENCES, COLORS, matchesSearchFilters } from '../../search-filters.js';
import { resolveFilters } from '../../search-hints.js';
import { buildCapsule } from '../../capsule-builder.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = process.env.CATALOG_DIR || path.join(root, 'data');
let catalogPromise;
let hintPromise;
async function getHints() {
  hintPromise ??= fs.readFile(path.join(dir, 'search-hints.json'), 'utf8').then(json => {
    const data = JSON.parse(json);
    if (data.model !== MODEL_ID || data.dim !== EMBED_DIM) throw new Error('Hints and model mismatch.');
    return data;
  }).catch(error => { hintPromise = null; throw error; });
  return hintPromise;
}
export function getCatalog() {
  catalogPromise ??= (async () => {
    const [json, bytes] = await Promise.all([fs.readFile(path.join(dir, 'catalog.json'), 'utf8'), fs.readFile(path.join(dir, 'catalog.vectors.bin'))]);
    const catalog = JSON.parse(json);
    if (catalog.model !== MODEL_ID || catalog.dim !== EMBED_DIM || catalog.count !== catalog.items.length || bytes.length !== catalog.count * catalog.dim * 4) throw new Error('Catalog and model mismatch. Rebuild the catalog.');
    const vectors = new Float32Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    return { ...catalog, vectors, byId: new Map(catalog.items.map(item => [item.id, item])) };
  })().catch(error => { catalogPromise = null; throw error; });
  return catalogPromise;
}

// Limit decoded pixels and normalise the image, including EXIF orientation, before inference.
export async function searchPhoto(bytes, { limit = 24, category = null, audience = 'all', color = 'any' } = {}) {
  if (category && category !== 'hoodie' && !CATEGORY_BY_KEY[category]) { const error = new Error('Неизвестная категория.'); error.status = 400; throw error; }
  if (!AUDIENCES.has(audience)) { const error = new Error('Неизвестный раздел.'); error.status = 400; throw error; }
  if (!COLORS.has(color)) { const error = new Error('Неизвестный цвет.'); error.status = 400; throw error; }
  const [catalog, hintsData] = await Promise.all([getCatalog(), getHints()]);
  const normalized = await sharp(bytes, { limitInputPixels: 40_000_000, failOn: 'error' }).rotate().resize(768, 768, { fit: 'inside', withoutEnlargement: true }).jpeg().toBuffer();
  const query = await embedImage(normalized, 'image/jpeg');
  const decision = resolveFilters({ vector: query, category, audience, color, hintsData });
  const scored = [];
  if (decision.audience) catalog.items.forEach((item, i) => {
    if (matchesSearchFilters(item, category, decision.audience, decision.color)) scored.push({ item, similarity: dot(query, catalog.vectors.subarray(i * catalog.dim, (i + 1) * catalog.dim)) });
  });
  scored.sort((a, b) => b.similarity - a.similarity);
  const indices = new Map(catalog.items.map((item, index) => [item.id, index]));
  const capsule = buildCapsule({ items: catalog.items, category, audience:decision.audience, color:decision.color,
    similarity: item => { const i=indices.get(item.id); return dot(query, catalog.vectors.subarray(i*catalog.dim,(i+1)*catalog.dim)); },
  });
  return { results: scored.slice(0, limit).map(({ item, similarity }) => ({ ...item, similarity: Number(similarity.toFixed(4)) })), ...decision, capsule };
}
