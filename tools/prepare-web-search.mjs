// Copy public, generated search assets before a Vite build or dev server.
import { mkdir, copyFile } from 'node:fs/promises';
import path from 'node:path';
const root = path.resolve(import.meta.dirname || new URL('..', import.meta.url).pathname, import.meta.dirname ? '..' : '.');
const out = path.join(root, 'public', 'search-data');
await mkdir(out, { recursive: true });
for (const file of ['catalog.json', 'catalog.vectors.bin', 'search-hints.json']) await copyFile(path.join(root, 'data', file), path.join(out, file));
const wasm = path.join(root, 'public', 'search-runtime');
await mkdir(wasm, { recursive: true });
for (const file of ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.mjs']) {
  await copyFile(path.join(root, 'node_modules', 'onnxruntime-web', 'dist', file), path.join(wasm, file));
}
