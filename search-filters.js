// Catalog source is a women's catalog with some explicitly labelled men's products.
// Do not infer a person's gender from their photo; use the user's selection.
const MALE = /\bmen(?:['’]s)?\b|\bmens\b|\bmale\b/i;
const UNISEX = /\bunisex\b/i;
const HOODIE = /\bhoodie\b|\bhooded (?:sweatshirt|pullover|sweater)\b/i;
export const AUDIENCES = new Set(['all', 'men', 'women']);
export function matchesSearchFilters(item, category, audience = 'all') {
  const text = [item.title, item.type, ...(Array.isArray(item.tags) ? item.tags : [])].filter(Boolean).join(' ');
  const male = MALE.test(text), unisex = UNISEX.test(text);
  if (audience === 'men' && !male && !unisex) return false;
  if (audience === 'women' && male && !unisex) return false;
  if (category === 'hoodie') return HOODIE.test(text);
  return !category || item.category === category;
}
