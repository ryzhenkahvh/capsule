// Catalog source is a women's catalog with some explicitly labelled men's products.
// The inferred section is a fallible suggestion; users can choose it themselves.
const MALE = /\bmen(?:['’]s)?\b|\bmens\b|\bmale\b/i;
const UNISEX = /\bunisex\b/i;
const HOODIE = /\bhoodie\b|\bhooded (?:sweatshirt|pullover|sweater)\b/i;
export const AUDIENCES = new Set(['auto', 'all', 'men', 'women']);
export const COLOR_PATTERNS = {
  black: /\bblack\b|\bonyx\b/i, white: /\bwhite\b|\bivory\b/i,
  gray: /\bgr[ae]y\b|\bcharcoal\b|\bsilver\b/i, brown: /\bbrown\b|\bmocha\b|\bchocolate\b/i,
  beige: /\bbeige\b|\bcream\b|\bnude\b|\bkhaki\b|\btan\b|\bcamel\b/i,
  blue: /\bblue\b|\bnavy\b|\bindigo\b/i, green: /\bgreen\b|\bolive\b|\bsage\b/i,
  red: /\bred\b|\bburgundy\b|\bwine\b|\bmaroon\b/i, pink: /\bpink\b|\bblush\b|\bfuchsia\b/i,
  purple: /\bpurple\b|\blavender\b|\blilac\b/i, yellow: /\byellow\b|\bmustard\b/i, orange: /\borange\b|\bcoral\b/i,
};
export const COLORS = new Set(['auto', 'any', ...Object.keys(COLOR_PATTERNS)]);
export function matchesSearchFilters(item, category, audience = 'all', color = null) {
  const text = [item.title, item.type, ...(Array.isArray(item.tags) ? item.tags : []), ...(Array.isArray(item.colors) ? item.colors : [])].filter(Boolean).join(' ');
  const male = MALE.test(text), unisex = UNISEX.test(text);
  if (audience === 'men' && !male && !unisex) return false;
  if (audience === 'women' && male && !unisex) return false;
  if (color && (!COLOR_PATTERNS[color] || !COLOR_PATTERNS[color].test(text))) return false;
  if (category === 'hoodie') return HOODIE.test(text);
  return !category || item.category === category;
}
