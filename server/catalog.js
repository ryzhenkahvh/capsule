// Identifiers of demo items that may be saved ("В капсулу") and the demo search output.
// The site is still a demonstration: no real prices, stock or store links live here.

const productIds = [
  'sweater', 'belt', 'gray-trousers', 'dress', 'blouse', 'trousers', 'lounge', 'jewelry', 'nails'
];
const lookIds = ['together', 'mens', 'evening', 'weekend', 'dress'];
const moodIds = Array.from({ length: 20 }, (_, i) => `mood-${String(i + 1).padStart(2, '0')}`);

export const SAVEABLE_IDS = new Set([...productIds, ...lookIds, ...moodIds, 'quote-1', 'quote-2', 'mascot', 'dress-look']);

// Same demo result sets the front end showed before the backend existed.
export const SAMPLE_RESULTS = {
  sweater: ['sweater', 'belt', 'gray-trousers'],
  blouse: ['blouse', 'trousers', 'dress'],
  dress: ['dress', 'blouse', 'trousers'],
};
export const DEFAULT_RESULTS = ['dress', 'blouse', 'trousers'];
