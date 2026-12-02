import assert from 'node:assert/strict';
import { estimateHints, resolveFilters } from '../search-hints.js';
const vector = new Float32Array(512); vector[0] = 1;
const p = n => { const v = new Array(512).fill(0); v[0] = n; return v; };
const data = { dim: 512, colors: ['black','white'], prototypes: {
  'hoodie:black': p(.30), 'hoodie:white': p(.25), 'audience:men': p(.29), 'audience:women': p(.25),
} };
assert.deepEqual(estimateHints(vector, 'hoodie', data), { color: 'black', audience: 'men' });
assert.deepEqual(resolveFilters({ vector, category: 'hoodie', audience: 'auto', color: 'auto', hintsData: data }), { hints: { color: 'black', audience: 'men' }, audience: 'men', color: 'black' });
assert.equal(resolveFilters({ vector, category: 'hoodie', audience: 'women', color: 'any', hintsData: data }).audience, 'women');
assert.equal(resolveFilters({ vector, category: 'hoodie', audience: 'women', color: 'any', hintsData: data }).color, null);
data.prototypes['hoodie:white'] = p(.2999); data.prototypes['audience:women'] = p(.289);
assert.deepEqual(estimateHints(vector, 'hoodie', data), { color: null, audience: null });
assert.equal(resolveFilters({ vector, category: 'hoodie', audience: 'auto', color: 'auto', hintsData: data }).audience, null);
console.log('PASS: automatic hints, confidence fallbacks, user overrides');
