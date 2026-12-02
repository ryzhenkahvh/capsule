// Deterministic, transparent wardrobe suggestions based on the photo's chosen category,
// colour and section. The photo is the anchor; products are real catalog entries.
import { COLOR_PATTERNS, matchesSearchFilters } from './search-filters.js';

const PLANS = {
  hoodie:['trousers','shoes','outerwear'], top:['trousers','shoes','outerwear'], sweater:['trousers','shoes','outerwear'],
  dress:['shoes','outerwear','bag'], jumpsuit:['shoes','outerwear','bag'],
  trousers:['top','shoes','outerwear'], shorts:['top','shoes','outerwear'], skirt:['top','shoes','outerwear'],
  outerwear:['top','trousers','shoes'], shoes:['top','trousers','outerwear'],
};
const PREFERRED = {
  trousers: /\b(jeans|denim|straight|cargo|chino|joggers|pants|trousers)\b/i,
  top: /\b(tee|t-shirt|shirt|blouse|top)\b/i,
  shoes: /\b(sneakers?|loafers?|flats?|boots?)\b/i,
  outerwear: /\b(jacket|coat|blazer|cardigan)\b/i,
  bag: /\b(crossbody|shoulder bag|tote|handbag)\b/i,
};
const EXCLUDE = /\b(swim|bikini|bridal|bride|wedding|costume|lingerie|underwear|maternity|pajama|pyjama|robe)\b/i;
const NEUTRAL = new Set(['black','white','gray','brown','beige','blue']);
const loudPattern = /\b(leopard|animal print|camouflage|camo|floral|sequins|glitter|rhinestone|metallic)\b/i;
function itemText(item) { return [item.title,item.type,...(item.tags || [])].filter(Boolean).join(' '); }
function itemColors(item) {
  // Product variants are more reliable than general catalog tags; tags are a fallback.
  const variants = (item.colors || []).join(' ');
  let found = Object.keys(COLOR_PATTERNS).filter(key => COLOR_PATTERNS[key].test(variants));
  if (!found.length) found = Object.keys(COLOR_PATTERNS).filter(key => COLOR_PATTERNS[key].test((item.tags || []).join(' ')));
  return found;
}
function score(item, category, anchorColor, similarity, anchorCategory) {
  const text = itemText(item), colors = itemColors(item);
  let value = Number.isFinite(similarity) ? similarity * 4 : 0;
  const name = [item.title,item.type].join(' ');
  if (PREFERRED[category]?.test(name)) value += 3;
  if (category === 'shoes' && /\b(sneakers?|loafers?|boots?)\b/i.test(name)) value += 3;
  if (category === 'shoes' && /\b(sandals?|heels?|stilettos?)\b/i.test(name)) value -= 3;
  if (category === 'trousers' && /\b(leggings|active|yoga|workout)\b/i.test(name)) value -= 3;
  if (anchorCategory === 'hoodie' && category === 'trousers') {
    if (/\b(jeans|denim|cargo|joggers?|chino)\b/i.test(name)) value += 3;
    if (/\b(dress pants|pleated|flared)\b/i.test(name)) value -= 3;
  }
  if (/\b(casual|everyday|basic|classic|solid)\b/i.test(text)) value += 1;
  if (loudPattern.test(text)) value -= 2;
  if (colors.some(c => NEUTRAL.has(c))) value += 2;
  if (anchorColor && colors.includes(anchorColor)) value += 0.25;
  if (!colors.length) value -= 0.5;
  return value;
}
export function buildCapsule({ items, category, audience, color, similarity = () => 0 }) {
  if (!audience) return { status:'need-audience', looks:[] };
  const slots = PLANS[category];
  if (!slots) return { status:'unsupported', looks:[] };
  const ranked = {};
  for (const slot of slots) {
    ranked[slot] = items.filter(item => item.inStock && item.url && item.image && matchesSearchFilters(item,slot,audience) && !EXCLUDE.test(itemText(item)))
      .map(item => ({ item, score:score(item,slot,color,similarity(item),category) }))
      .sort((a,b) => b.score-a.score || a.item.id.localeCompare(b.item.id)).map(x=>x.item);
  }
  // A second look changes the main complement; shoes and outerwear can be reused,
  // making this a small capsule rather than unrelated collections.
  if (!ranked[slots[0]].length) return { status:'no-complement', missing:slots, looks:[] };
  const looks = [];
  const count = Math.min(2, ranked[slots[0]].length);
  for (let i=0;i<count;i++) {
    const parts = slots.map((slot,index)=>({ slot, product:ranked[slot][index === 0 ? i : 0] || null }));
    looks.push({ name: i === 0 ? 'Образ 1 · на каждый день' : 'Образ 2 · ещё один вариант', parts, complete:parts.every(p => p.product) });
  }
  return { status:'ready', looks };
}
