// Body analysis for the fitting section: estimates figure type and bust/waist/hips
// from a full-length photo. Runs in the browser with Hugging Face models via
// transformers.js (loaded on demand). All numbers are estimates the user can edit.

const TRANSFORMERS_URL = 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.8.1/dist/transformers.min.js';
const SEG_MODEL = 'mattmdjaga/segformer_b2_clothes';
const POSE_MODEL = 'onnx-community/vitpose-base-simple';
const ARM_LABELS = ['Left-arm', 'Right-arm'];

// Largest 4-connected region of person pixels. Keeps one person when several are in frame.
export function largestComponent(person, w, h) {
  const seen = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let best = null, bestSize = 0;
  for (let s = 0; s < w * h; s++) {
    if (!person[s] || seen[s]) continue;
    let head = 0, tail = 0, size = 0;
    queue[tail++] = s; seen[s] = 1;
    while (head < tail) {
      const p = queue[head++]; size++;
      const x = p % w, y = (p - x) / w;
      if (x > 0 && person[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; queue[tail++] = p - 1; }
      if (x < w - 1 && person[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; queue[tail++] = p + 1; }
      if (y > 0 && person[p - w] && !seen[p - w]) { seen[p - w] = 1; queue[tail++] = p - w; }
      if (y < h - 1 && person[p + w] && !seen[p + w]) { seen[p + w] = 1; queue[tail++] = p + w; }
    }
    if (size > bestSize) { bestSize = size; best = queue.slice(0, tail); }
  }
  if (!best) return null;
  const mask = new Uint8Array(w * h);
  for (const p of best) mask[p] = 1;
  return { mask, size: bestSize };
}

// labelMasks: { [label]: Uint8Array(w*h) }, keypoints: 17 x {x, y, score} (COCO order).
export function analyzeBody({ w, h, labelMasks, keypoints, heightCm }) {
  const all = new Uint8Array(w * h);
  for (const [label, m] of Object.entries(labelMasks)) {
    if (label === 'Background') continue;
    for (let i = 0; i < m.length; i++) if (m[i]) all[i] = 1;
  }
  const comp = largestComponent(all, w, h);
  if (!comp || comp.size < 0.02 * w * h) return { ok: false, reason: 'На фото не видно человека в полный рост.' };
  const person = comp.mask;

  let top = -1, bottom = -1;
  for (let y = 0; y < h && top < 0; y++) for (let x = 0; x < w; x++) if (person[y * w + x]) { top = y; break; }
  for (let y = h - 1; y >= 0 && bottom < 0; y--) for (let x = 0; x < w; x++) if (person[y * w + x]) { bottom = y; break; }
  const heightPx = bottom - top;
  const warnings = [];
  if (bottom >= h - 3) warnings.push('Ноги обрезаны краем фото, замеры по бёдрам и росту могут быть неточны.');

  const kp = (i) => (keypoints[i] && keypoints[i].score >= 0.3 ? keypoints[i] : null);
  const sh = [kp(5), kp(6)].filter(Boolean), hp = [kp(11), kp(12)].filter(Boolean);
  if (!sh.length || !hp.length) return { ok: false, reason: 'Не видно плечи или бёдра. Сними фото в полный рост, прямо.' };
  const avg = (a, f) => a.reduce((s, p) => s + p[f], 0) / a.length;
  const shoulderY = avg(sh, 'y'), hipY = avg(hp, 'y'), centerX = avg(hp, 'x');
  const torso = hipY - shoulderY;
  if (torso <= 0) return { ok: false, reason: 'Не удалось определить положение фигуры. Попробуй другое фото.' };
  const pxPerCm = heightPx / heightCm;

  // Torso window centred on the body line. Shoulder joints sit inside the torso edges,
  // so the window is widened from the joint span; sleeves hang outside it.
  const jointSpan = sh.length === 2 ? Math.abs(sh[0].x - sh[1].x) : 0.3 * w;
  const halfWin = 0.5 * jointSpan * 1.3;
  const winL = centerX - halfWin, winR = centerX + halfWin;

  // Width of the connected body run around the body's centre line on a row.
  const runWidth = (y) => {
    const row = Math.round(y);
    if (row < 0 || row >= h) return 0;
    const base = row * w;
    let c = Math.min(w - 1, Math.max(0, Math.round(centerX)));
    if (!person[base + c]) {
      let found = -1;
      for (let d = 1; d < w && found < 0; d++) {
        if (c - d >= 0 && person[base + c - d]) found = c - d;
        else if (c + d < w && person[base + c + d]) found = c + d;
      }
      if (found < 0) return 0;
      c = found;
    }
    let l = c, r = c;
    while (l > 0 && person[base + l - 1] && l - 1 >= winL) l--;
    while (r < w - 1 && person[base + r + 1] && r + 1 <= winR) r++;
    return r - l + 1;
  };
  const widthAt = (y) => { let s = 0; const ds = [-4, -2, 0, 2, 4]; for (const d of ds) s += runWidth(y + d); return s / ds.length; };

  const bustY = shoulderY + 0.25 * torso;
  const waistY = shoulderY + 0.62 * torso;
  const hipsY = hipY + 0.06 * torso;
  const wShoulder = widthAt(shoulderY + 0.05 * torso), wBust = widthAt(bustY), wWaist = widthAt(waistY), wHips = widthAt(hipsY);
  if (!(wShoulder && wBust && wWaist && wHips)) return { ok: false, reason: 'Не удалось измерить фигуру. Попробуй другое фото.' };

  // Circumference of an ellipse from the front width and an assumed depth ratio.
  const circ = (wPx, depthRatio) => {
    const a = wPx / 2, b = (wPx * depthRatio) / 2;
    return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
  };
  const toCm = (v) => Math.round(v / pxPerCm);
  const bust = toCm(circ(wBust, 0.7)), waist = toCm(circ(wWaist, 0.65)), hips = toCm(circ(wHips, 0.8));

  const sRatio = wShoulder / wHips, wh = wWaist / wHips;
  let bodyType;
  if (sRatio > 1.05) bodyType = 'inverted';
  else if (sRatio < 0.95) bodyType = 'triangle';
  else if (wh < 0.78) bodyType = 'hourglass';
  else if (wh > 0.9) bodyType = 'oval';
  else bodyType = 'rectangle';

  return { ok: true, bodyType, bust, waist, hips, heightCm, warnings,
    debug: { heightPx, top, bottom, pxPerCm: +pxPerCm.toFixed(3), sRatio: +sRatio.toFixed(2), wh: +wh.toFixed(2), wShoulder: Math.round(wShoulder), wBust: Math.round(wBust), wWaist: Math.round(wWaist), wHips: Math.round(wHips), shoulderY: Math.round(shoulderY), hipY: Math.round(hipY), centerX: Math.round(centerX), kps: keypoints.slice(5,13).map(k => [Math.round(k.x), Math.round(k.y), +k.score.toFixed(2)]) } };
}

// Runs both models on an image URL and returns the analysis. Models are cached by the browser.
let modelsPromise = null;
export function loadModels(onStatus = () => {}) {
  if (!modelsPromise) {
    modelsPromise = (async () => {
      onStatus('Загружаем модели (около 200 МБ, один раз)…');
      const tf = await import(/* @vite-ignore */ TRANSFORMERS_URL);
      const seg = await tf.pipeline('image-segmentation', SEG_MODEL, { dtype: 'fp32' });
      const processor = await tf.AutoProcessor.from_pretrained(POSE_MODEL);
      const pose = await tf.AutoModel.from_pretrained(POSE_MODEL, { dtype: 'q8' });
      return { tf, seg, processor, pose };
    })().catch(err => { modelsPromise = null; throw err; });
  }
  return modelsPromise;
}

export async function analyzePhoto(url, heightCm, onStatus = () => {}) {
  const { tf, seg, processor, pose } = await loadModels(onStatus);
  onStatus('Ищем фигуру на фото…');
  const img = await tf.RawImage.read(url);
  const w = img.width, h = img.height;
  const segOut = await seg(img);
  const labelMasks = {};
  for (const s of segOut) {
    const arr = new Uint8Array(w * h), d = s.mask.data, ch = s.mask.channels;
    for (let i = 0; i < w * h; i++) arr[i] = d[i * ch] > 127 ? 1 : 0;
    labelMasks[s.label] = arr;
  }
  onStatus('Определяем позу…');
  const boxes = [[[0, 0, w, h]]];
  const out = await pose(await processor(img, { boxes }));
  const ip = processor.image_processor ?? processor;
  const kp = ip.post_process_pose_estimation(out.heatmaps, boxes)[0][0];
  const keypoints = kp.keypoints.map((k, i) => ({ x: k.x ?? k[0], y: k.y ?? k[1], score: kp.scores[i] }));
  return analyzeBody({ w, h, labelMasks, keypoints, heightCm });
}
