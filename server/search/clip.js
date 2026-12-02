// CLIP wrapper: turns a photo (or a phrase) into a unit-length vector of the same space.
// The model is downloaded once from Hugging Face into MODEL_CACHE_DIR and then runs locally on CPU.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AutoProcessor, CLIPVisionModelWithProjection, RawImage, env } from '@huggingface/transformers';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const MODEL_ID = process.env.SEARCH_MODEL || 'Xenova/clip-vit-base-patch32';
export const EMBED_DIM = 512;

env.cacheDir = process.env.MODEL_CACHE_DIR || path.join(ROOT, '.cache', 'models');

let visionParts;

// Loading is lazy: the heavy model is only pulled into memory on the first search.
export function loadVision() {
  visionParts ??= (async () => {
    const [processor, model] = await Promise.all([
      AutoProcessor.from_pretrained(MODEL_ID),
      CLIPVisionModelWithProjection.from_pretrained(MODEL_ID, { dtype: 'q8' }),
    ]);
    return { processor, model };
  })().catch(error => { visionParts = null; throw error; });
  return visionParts;
}

function unit(vector) {
  let sum = 0;
  for (let i = 0; i < vector.length; i++) sum += vector[i] * vector[i];
  const norm = Math.sqrt(sum) || 1;
  const out = new Float32Array(vector.length);
  for (let i = 0; i < vector.length; i++) out[i] = vector[i] / norm;
  return out;
}

export async function decodeImage(bytes, mime = 'image/jpeg') {
  return RawImage.fromBlob(new Blob([bytes], { type: mime }));
}

// bytes: Buffer/Uint8Array of a JPEG, PNG or WebP image. Returns Float32Array(EMBED_DIM).
export async function embedImage(bytes, mime) {
  const [vector] = await embedImages([await decodeImage(bytes, mime)]);
  return vector;
}

// images: RawImage[]. One forward pass for the whole batch; returns one unit vector per image.
export async function embedImages(images) {
  const { processor, model } = await loadVision();
  const inputs = await processor(images);
  const { image_embeds: embeds } = await model(inputs);
  const [rows, dim] = embeds.dims;
  const data = embeds.data;
  return Array.from({ length: rows }, (_, row) => unit(data.subarray(row * dim, (row + 1) * dim)));
}

export function dot(a, b) {
  let sum = 0;
  for (let i = 0; i < a.length; i++) sum += a[i] * b[i];
  return sum;
}

