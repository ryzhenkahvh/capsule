import { matchesSearchFilters } from './search-filters.js';
import { resolveFilters } from './search-hints.js';
import { buildCapsule } from './capsule-builder.js';
import asyncWasmUrl from './node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm?url';
import plainWasmUrl from './node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url';
// PHP-compatible visual search: inference and ranking happen locally in the user's browser.
// Only the model and the public catalog are downloaded; no photo is sent to the model host.
let modelPromise;
let catalogPromise;
let cachedEmbedding = null;
const MODEL = 'Xenova/clip-vit-base-patch32';
async function modelParts(progress) {
  modelPromise ??= (async () => {
    const { AutoProcessor, CLIPVisionModelWithProjection, RawImage, env } = await import('@huggingface/transformers');
    env.backends.onnx.wasm.numThreads = 1; // shared hosting need not enable cross-origin isolation
    // Safari before 26 needs the non-asyncify build (same fallback as Transformers.js).
    const safari = /Version\/(\d+).*Safari/.exec(navigator.userAgent);
    const plain = safari && !/Chrome|Chromium|CriOS|Edg/.test(navigator.userAgent) && Number(safari[1]) < 26;
    env.backends.onnx.wasm.wasmPaths = {
      mjs: new URL(`/search-runtime/ort-wasm-simd-threaded${plain ? '' : '.asyncify'}.mjs`, location.origin).href,
      wasm: new URL(plain ? plainWasmUrl : asyncWasmUrl, location.origin).href,
    };
    const [processor, model] = await Promise.all([
      AutoProcessor.from_pretrained(MODEL),
      CLIPVisionModelWithProjection.from_pretrained(MODEL, { device: 'wasm', dtype: 'q8', progress_callback: event => { if (event.status === 'progress' && event.file?.includes('vision_model') && Number.isFinite(event.progress)) progress(`Загружаем модель: ${Math.min(100,Math.round(event.progress))}%`); } }),
    ]);
    return { processor, model, RawImage };
  })().catch(error => { modelPromise = null; throw error; });
  return modelPromise;
}
async function catalogData() {
  catalogPromise ??= (async () => {
    const [meta, binary, hintResponse] = await Promise.all([fetch('/search-data/catalog.json'), fetch('/search-data/catalog.vectors.bin'), fetch('/search-data/search-hints.json')]);
    if (!meta.ok || !binary.ok || !hintResponse.ok) throw new Error('Каталог временно недоступен.');
    const [catalog, bytes, hintsData] = await Promise.all([meta.json(), binary.arrayBuffer(), hintResponse.json()]);
    if (catalog.model !== MODEL || catalog.dim !== 512 || catalog.count !== catalog.items?.length || bytes.byteLength !== catalog.count * 512 * 4) throw new Error('Каталог повреждён или требует обновления.');
    if (hintsData.model !== MODEL || hintsData.dim !== 512) throw new Error('Модель распознавания требует обновления.');
    return { catalog, vectors: new Float32Array(bytes), hintsData };
  })().catch(error => { catalogPromise = null; throw error; });
  return catalogPromise;
}
async function searchInBrowser(photo, category, audience, color, cacheKey, progress) {
  progress('Загружаем модель и каталог…');
  const [{ processor, model, RawImage }, { catalog, vectors, hintsData }] = await Promise.all([modelParts(progress), catalogData()]);
  progress('Распознаём фото и собираем образы…');
  let query = cachedEmbedding?.key === cacheKey ? cachedEmbedding.query : null;
  if (!query) {
    const source = typeof photo === 'string' ? await RawImage.read(photo) : await RawImage.fromBlob(photo);
    const { image_embeds } = await model(await processor(source));
    if (image_embeds.data.length !== 512) throw new Error('Не удалось распознать изображение.');
    let squared = 0;
    for (const n of image_embeds.data) squared += n * n;
    const norm = Math.sqrt(squared);
    if (!Number.isFinite(norm) || norm === 0) throw new Error('Не удалось распознать изображение.');
    query = Float32Array.from(image_embeds.data, n => n / norm);
    cachedEmbedding = { key: cacheKey, query };
  }
  const decision = resolveFilters({ vector: query, category, audience, color, hintsData });
  const scores = [];
  if (decision.audience) catalog.items.forEach((item, index) => {
    if (!matchesSearchFilters(item, category, decision.audience, decision.color)) return;
    let similarity = 0, offset = index * 512;
    for (let k = 0; k < 512; k++) similarity += query[k] * vectors[offset + k];
    scores.push({ ...item, similarity: Math.round(similarity * 10000) / 10000 });
  });
  scores.sort((a, b) => b.similarity - a.similarity);
  const indexById = new Map(catalog.items.map((item, index) => [item.id, index]));
  const capsule = buildCapsule({ items: catalog.items, category, audience: decision.audience, color: decision.color,
    similarity: item => { const offset = indexById.get(item.id) * 512; let s = 0; for (let k=0;k<512;k++) s += query[k] * vectors[offset+k]; return s; },
  });
  return { results: scores.slice(0, 24), ...decision, capsule };
}

self.onmessage = async event => {
  const { id, photo, category, audience, color, cacheKey } = event.data;
  try {
    const result = await searchInBrowser(photo, category, audience, color, cacheKey, progress => self.postMessage({ id, progress }));
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error?.message || 'Не удалось выполнить поиск.' });
  }
};
