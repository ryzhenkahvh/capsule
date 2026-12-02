import { matchesSearchFilters } from './search-filters.js';
import asyncWasmUrl from './node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.asyncify.wasm?url';
import plainWasmUrl from './node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm?url';
// PHP-compatible visual search: inference and ranking happen locally in the user's browser.
// Only the model and the public catalog are downloaded; no photo is sent to the model host.
let modelPromise;
let catalogPromise;
const MODEL = 'Xenova/clip-vit-base-patch32';
async function modelParts() {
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
      CLIPVisionModelWithProjection.from_pretrained(MODEL, { device: 'wasm', dtype: 'q8' }),
    ]);
    return { processor, model, RawImage };
  })().catch(error => { modelPromise = null; throw error; });
  return modelPromise;
}
async function catalogData() {
  catalogPromise ??= (async () => {
    const [meta, binary] = await Promise.all([fetch('/search-data/catalog.json'), fetch('/search-data/catalog.vectors.bin')]);
    if (!meta.ok || !binary.ok) throw new Error('Каталог временно недоступен.');
    const [catalog, bytes] = await Promise.all([meta.json(), binary.arrayBuffer()]);
    if (catalog.model !== MODEL || catalog.dim !== 512 || catalog.count !== catalog.items?.length || bytes.byteLength !== catalog.count * 512 * 4) throw new Error('Каталог повреждён или требует обновления.');
    return { catalog, vectors: new Float32Array(bytes) };
  })().catch(error => { catalogPromise = null; throw error; });
  return catalogPromise;
}
async function searchInBrowser(photo, category = '', audience = 'all') {
  const [{ processor, model, RawImage }, { catalog, vectors }] = await Promise.all([modelParts(), catalogData()]);
  const source = typeof photo === 'string' ? await RawImage.read(photo) : await RawImage.fromBlob(photo);
  const { image_embeds } = await model(await processor(source));
  const query = image_embeds.data;
  if (query.length !== 512) throw new Error('Не удалось распознать изображение.');
  let squared = 0;
  for (const n of query) squared += n * n;
  const norm = Math.sqrt(squared);
  if (!Number.isFinite(norm) || norm === 0) throw new Error('Не удалось распознать изображение.');
  const scores = [];
  catalog.items.forEach((item, index) => {
    if (!matchesSearchFilters(item, category, audience)) return;
    let similarity = 0, offset = index * 512;
    for (let k = 0; k < 512; k++) similarity += query[k] / norm * vectors[offset + k];
    scores.push({ ...item, similarity: Math.round(similarity * 10000) / 10000 });
  });
  scores.sort((a, b) => b.similarity - a.similarity);
  return scores.slice(0, 24);
}

self.onmessage = async event => {
  const { id, photo, category, audience } = event.data;
  try {
    const results = await searchInBrowser(photo, category, audience);
    self.postMessage({ id, results });
  } catch (error) {
    self.postMessage({ id, error: error?.message || 'Не удалось выполнить поиск.' });
  }
};
