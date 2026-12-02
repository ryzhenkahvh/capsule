import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildCapsule } from '../capsule-builder.js';
import { matchesSearchFilters } from '../search-filters.js';
const items = JSON.parse(fs.readFileSync(new URL('../data/catalog.json', import.meta.url))).items;
const opts = {items,category:'hoodie',audience:'men',color:'black'};
const capsule = buildCapsule(opts);
assert.equal(capsule.status,'ready'); assert.equal(capsule.looks.length,2);
for (const look of capsule.looks) {
  assert.equal(look.complete,false);
  assert.deepEqual(look.parts.map(x=>x.slot),['trousers','shoes','outerwear']);
  assert.ok(look.parts[0].product);
  assert.equal(look.parts[1].product,null);
  assert.equal(look.parts[2].product,null);
  for (const {product,slot} of look.parts) if (product) {
    assert.ok(matchesSearchFilters(product,slot,'men'));
    assert.ok(items.find(x=>x.id===product.id));
  }
}
assert.notEqual(capsule.looks[0].parts[0].product.id,capsule.looks[1].parts[0].product.id);
const women=buildCapsule({...opts,audience:'women',category:'sweater'});
assert.equal(women.status,'ready');assert.ok(women.looks.some(l=>l.complete));
assert.equal(women.looks[0].parts[1].product.id,women.looks[1].parts[1].product.id);
assert.equal(buildCapsule({...opts,audience:null}).status,'need-audience');
assert.equal(buildCapsule({...opts,category:'swimwear'}).status,'unsupported');
assert.equal(buildCapsule({...opts,items:[]}).status,'no-complement');
console.log('PASS: real catalog capsule, audience/slots, reused pieces and incomplete-state handling');
