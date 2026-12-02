const MALE = /\bmen(?:['’]s)?\b|\bmens\b|\bmale\b/i;
const UNISEX = /\bunisex\b/i;
const HOODIE = /\bhoodie\b|\bhooded (?:sweatshirt|pullover|sweater)\b/i;
const COLOR_PATTERNS = {
  black: /\bblack\b|\bonyx\b/i,
  white: /\bwhite\b|\bivory\b/i,
  gray: /\bgr[ae]y\b|\bcharcoal\b|\bsilver\b/i,
  brown: /\bbrown\b|\bmocha\b|\bchocolate\b/i,
  beige: /\bbeige\b|\bcream\b|\bnude\b|\bkhaki\b|\btan\b|\bcamel\b/i,
  blue: /\bblue\b|\bnavy\b|\bindigo\b/i,
  green: /\bgreen\b|\bolive\b|\bsage\b/i,
  red: /\bred\b|\bburgundy\b|\bwine\b|\bmaroon\b/i,
  pink: /\bpink\b|\bblush\b|\bfuchsia\b/i,
  purple: /\bpurple\b|\blavender\b|\blilac\b/i,
  yellow: /\byellow\b|\bmustard\b/i,
  orange: /\borange\b|\bcoral\b/i
};
/* @__PURE__ */ new Set(["auto", "any", ...Object.keys(COLOR_PATTERNS)]);
function matchesSearchFilters(item, category, audience = "all", color = null) {
  const text = [item.title, item.type, ...Array.isArray(item.tags) ? item.tags : [], ...Array.isArray(item.colors) ? item.colors : []].filter(Boolean).join(" ");
  const male = MALE.test(text), unisex = UNISEX.test(text);
  if (audience === "men" && !male && !unisex) return false;
  if (audience === "women" && male && !unisex) return false;
  if (color && (!COLOR_PATTERNS[color] || !COLOR_PATTERNS[color].test(text))) return false;
  if (category === "hoodie") return HOODIE.test(text);
  return !category || item.category === category;
}
function dot(a, b) {
  if (!b || b.length !== a.length) throw new Error("Модель распознавания требует обновления.");
  let s = 0;
  for (let i = 0; i < a.length; i++) s += a[i] * b[i];
  return s;
}
function estimateHints(vector, category, data) {
  if (data?.dim !== vector.length || !data.prototypes || !Array.isArray(data.colors)) throw new Error("Модель распознавания требует обновления.");
  const scores = data.colors.map((color2) => ({ color: color2, score: dot(vector, data.prototypes[`${category}:${color2}`]) })).sort((a, b) => b.score - a.score);
  const color = scores.length > 1 && scores[0].score - scores[1].score >= 15e-4 ? scores[0].color : null;
  const men = dot(vector, data.prototypes["audience:men"]);
  const women = dot(vector, data.prototypes["audience:women"]);
  const difference = men - women;
  const audience = Math.abs(difference) >= 0.012 ? difference > 0 ? "men" : "women" : null;
  return { color, audience };
}
function resolveFilters({ vector, category, audience, color, hintsData }) {
  const hints = estimateHints(vector, category || "all", hintsData);
  return {
    hints,
    audience: audience === "auto" ? hints.audience : audience,
    color: color === "auto" ? hints.color : color === "any" ? null : color
  };
}
const PLANS = {
  hoodie: ["trousers", "shoes", "outerwear"],
  top: ["trousers", "shoes", "outerwear"],
  sweater: ["trousers", "shoes", "outerwear"],
  dress: ["shoes", "outerwear", "bag"],
  jumpsuit: ["shoes", "outerwear", "bag"],
  trousers: ["top", "shoes", "outerwear"],
  shorts: ["top", "shoes", "outerwear"],
  skirt: ["top", "shoes", "outerwear"],
  outerwear: ["top", "trousers", "shoes"],
  shoes: ["top", "trousers", "outerwear"]
};
const PREFERRED = {
  trousers: /\b(jeans|denim|straight|cargo|chino|joggers|pants|trousers)\b/i,
  top: /\b(tee|t-shirt|shirt|blouse|top)\b/i,
  shoes: /\b(sneakers?|loafers?|flats?|boots?)\b/i,
  outerwear: /\b(jacket|coat|blazer|cardigan)\b/i,
  bag: /\b(crossbody|shoulder bag|tote|handbag)\b/i
};
const EXCLUDE = /\b(swim|bikini|bridal|bride|wedding|costume|lingerie|underwear|maternity|pajama|pyjama|robe)\b/i;
const NEUTRAL = /* @__PURE__ */ new Set(["black", "white", "gray", "brown", "beige", "blue"]);
const loudPattern = /\b(leopard|animal print|camouflage|camo|floral|sequins|glitter|rhinestone|metallic)\b/i;
function itemText(item) {
  return [item.title, item.type, ...item.tags || []].filter(Boolean).join(" ");
}
function itemColors(item) {
  const variants = (item.colors || []).join(" ");
  let found = Object.keys(COLOR_PATTERNS).filter((key) => COLOR_PATTERNS[key].test(variants));
  if (!found.length) found = Object.keys(COLOR_PATTERNS).filter((key) => COLOR_PATTERNS[key].test((item.tags || []).join(" ")));
  return found;
}
function score(item, category, anchorColor, similarity, anchorCategory) {
  const text = itemText(item), colors = itemColors(item);
  let value = Number.isFinite(similarity) ? similarity * 4 : 0;
  const name = [item.title, item.type].join(" ");
  if (PREFERRED[category]?.test(name)) value += 3;
  if (category === "shoes" && /\b(sneakers?|loafers?|boots?)\b/i.test(name)) value += 3;
  if (category === "shoes" && /\b(sandals?|heels?|stilettos?)\b/i.test(name)) value -= 3;
  if (category === "trousers" && /\b(leggings|active|yoga|workout)\b/i.test(name)) value -= 3;
  if (anchorCategory === "hoodie" && category === "trousers") {
    if (/\b(jeans|denim|cargo|joggers?|chino)\b/i.test(name)) value += 3;
    if (/\b(dress pants|pleated|flared)\b/i.test(name)) value -= 3;
  }
  if (/\b(casual|everyday|basic|classic|solid)\b/i.test(text)) value += 1;
  if (loudPattern.test(text)) value -= 2;
  if (colors.some((c) => NEUTRAL.has(c))) value += 2;
  if (anchorColor && colors.includes(anchorColor)) value += 0.25;
  if (!colors.length) value -= 0.5;
  return value;
}
function buildCapsule({ items, category, audience, color, similarity = () => 0 }) {
  if (!audience) return { status: "need-audience", looks: [] };
  const slots = PLANS[category];
  if (!slots) return { status: "unsupported", looks: [] };
  const ranked = {};
  for (const slot of slots) {
    ranked[slot] = items.filter((item) => item.inStock && item.url && item.image && matchesSearchFilters(item, slot, audience) && !EXCLUDE.test(itemText(item))).map((item) => ({ item, score: score(item, slot, color, similarity(item), category) })).sort((a, b) => b.score - a.score || a.item.id.localeCompare(b.item.id)).map((x) => x.item);
  }
  if (!ranked[slots[0]].length) return { status: "no-complement", missing: slots, looks: [] };
  const looks = [];
  const count = Math.min(2, ranked[slots[0]].length);
  for (let i = 0; i < count; i++) {
    const parts = slots.map((slot, index) => ({ slot, product: ranked[slot][index === 0 ? i : 0] || null }));
    looks.push({ name: i === 0 ? "Образ 1 · на каждый день" : "Образ 2 · ещё один вариант", parts, complete: parts.every((p) => p.product) });
  }
  return { status: "ready", looks };
}
var asyncWasmUrl = "/assets/ort-wasm-simd-threaded.asyncify-CxOG5pUO.wasm";
var plainWasmUrl = "/assets/ort-wasm-simd-threaded-4byDm7i3.wasm";
let modelPromise;
let catalogPromise;
let cachedEmbedding = null;
const MODEL = "Xenova/clip-vit-base-patch32";
async function modelParts(progress) {
  modelPromise ?? (modelPromise = (async () => {
    const { AutoProcessor, CLIPVisionModelWithProjection, RawImage, env } = await import("./transformers.web-IBaGcwqD.js");
    env.backends.onnx.wasm.numThreads = 1;
    const safari = /Version\/(\d+).*Safari/.exec(navigator.userAgent);
    const plain = safari && !/Chrome|Chromium|CriOS|Edg/.test(navigator.userAgent) && Number(safari[1]) < 26;
    env.backends.onnx.wasm.wasmPaths = {
      mjs: new URL(`/search-runtime/ort-wasm-simd-threaded${plain ? "" : ".asyncify"}.mjs`, location.origin).href,
      wasm: new URL(plain ? plainWasmUrl : asyncWasmUrl, location.origin).href
    };
    const [processor, model] = await Promise.all([
      AutoProcessor.from_pretrained(MODEL),
      CLIPVisionModelWithProjection.from_pretrained(MODEL, { device: "wasm", dtype: "q8", progress_callback: (event) => {
        if (event.status === "progress" && event.file?.includes("vision_model") && Number.isFinite(event.progress)) progress(`Загружаем модель: ${Math.min(100, Math.round(event.progress))}%`);
      } })
    ]);
    return { processor, model, RawImage };
  })().catch((error) => {
    modelPromise = null;
    throw error;
  }));
  return modelPromise;
}
async function catalogData() {
  catalogPromise ?? (catalogPromise = (async () => {
    const [meta, binary, hintResponse] = await Promise.all([fetch("/search-data/catalog.json"), fetch("/search-data/catalog.vectors.bin"), fetch("/search-data/search-hints.json")]);
    if (!meta.ok || !binary.ok || !hintResponse.ok) throw new Error("Каталог временно недоступен.");
    const [catalog, bytes, hintsData] = await Promise.all([meta.json(), binary.arrayBuffer(), hintResponse.json()]);
    if (catalog.model !== MODEL || catalog.dim !== 512 || catalog.count !== catalog.items?.length || bytes.byteLength !== catalog.count * 512 * 4) throw new Error("Каталог повреждён или требует обновления.");
    if (hintsData.model !== MODEL || hintsData.dim !== 512) throw new Error("Модель распознавания требует обновления.");
    return { catalog, vectors: new Float32Array(bytes), hintsData };
  })().catch((error) => {
    catalogPromise = null;
    throw error;
  }));
  return catalogPromise;
}
async function searchInBrowser(photo, category, audience, color, cacheKey, progress) {
  progress("Загружаем модель и каталог…");
  const [{ processor, model, RawImage }, { catalog, vectors, hintsData }] = await Promise.all([modelParts(progress), catalogData()]);
  progress("Распознаём фото и собираем образы…");
  let query = cachedEmbedding?.key === cacheKey ? cachedEmbedding.query : null;
  if (!query) {
    const source = typeof photo === "string" ? await RawImage.read(photo) : await RawImage.fromBlob(photo);
    const { image_embeds } = await model(await processor(source));
    if (image_embeds.data.length !== 512) throw new Error("Не удалось распознать изображение.");
    let squared = 0;
    for (const n of image_embeds.data) squared += n * n;
    const norm = Math.sqrt(squared);
    if (!Number.isFinite(norm) || norm === 0) throw new Error("Не удалось распознать изображение.");
    query = Float32Array.from(image_embeds.data, (n) => n / norm);
    cachedEmbedding = { key: cacheKey, query };
  }
  const decision = resolveFilters({ vector: query, category, audience, color, hintsData });
  const scores = [];
  if (decision.audience) catalog.items.forEach((item, index) => {
    if (!matchesSearchFilters(item, category, decision.audience, decision.color)) return;
    let similarity = 0, offset = index * 512;
    for (let k = 0; k < 512; k++) similarity += query[k] * vectors[offset + k];
    scores.push({ ...item, similarity: Math.round(similarity * 1e4) / 1e4 });
  });
  scores.sort((a, b) => b.similarity - a.similarity);
  const indexById = new Map(catalog.items.map((item, index) => [item.id, index]));
  const capsule = buildCapsule({
    items: catalog.items,
    category,
    audience: decision.audience,
    color: decision.color,
    similarity: (item) => {
      const offset = indexById.get(item.id) * 512;
      let s = 0;
      for (let k = 0; k < 512; k++) s += query[k] * vectors[offset + k];
      return s;
    }
  });
  return { results: scores.slice(0, 24), ...decision, capsule };
}
self.onmessage = async (event) => {
  const { id, photo, category, audience, color, cacheKey } = event.data;
  try {
    const result = await searchInBrowser(photo, category, audience, color, cacheKey, (progress) => self.postMessage({ id, progress }));
    self.postMessage({ id, result });
  } catch (error) {
    self.postMessage({ id, error: error?.message || "Не удалось выполнить поиск." });
  }
};
