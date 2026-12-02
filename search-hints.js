// Zero-shot hints from the same CLIP image vector used for retrieval.
// These are fallible suggestions about the garment/marketplace section, not facts about a person's identity.
export const COLOR_LABELS = {
  black: 'чёрный', white: 'белый', gray: 'серый', brown: 'коричневый', beige: 'бежевый',
  blue: 'синий', green: 'зелёный', red: 'красный', pink: 'розовый', purple: 'фиолетовый',
  yellow: 'жёлтый', orange: 'оранжевый',
};
function dot(a, b) { if (!b || b.length !== a.length) throw new Error('Модель распознавания требует обновления.'); let s=0; for (let i=0; i<a.length; i++) s += a[i] * b[i]; return s; }
export function estimateHints(vector, category, data) {
  if (data?.dim !== vector.length || !data.prototypes || !Array.isArray(data.colors)) throw new Error('Модель распознавания требует обновления.');
  const scores = data.colors.map(color => ({ color, score: dot(vector, data.prototypes[`${category}:${color}`]) })).sort((a,b) => b.score - a.score);
  const color = scores.length > 1 && scores[0].score - scores[1].score >= 0.0015 ? scores[0].color : null;
  const men = dot(vector, data.prototypes['audience:men']);
  const women = dot(vector, data.prototypes['audience:women']);
  const difference = men - women;
  const audience = Math.abs(difference) >= 0.012 ? (difference > 0 ? 'men' : 'women') : null;
  return { color, audience };
}
export function resolveFilters({ vector, category, audience, color, hintsData }) {
  const hints = estimateHints(vector, category || 'all', hintsData);
  return {
    hints,
    audience: audience === 'auto' ? hints.audience : audience,
    color: color === 'auto' ? hints.color : (color === 'any' ? null : color),
  };
}
