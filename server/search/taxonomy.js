// Garment taxonomy shared by the catalog builder and the search engine.
// `prompt` is what CLIP sees (English), `label` is what the user sees (Russian).

export const CATEGORIES = [
  { key: 'dress', label: 'Платье', prompt: 'a photo of a dress' },
  { key: 'top', label: 'Топ или блуза', prompt: 'a photo of a blouse, a shirt or a top' },
  { key: 'sweater', label: 'Свитер или худи', prompt: 'a photo of a sweater, a cardigan or a hoodie' },
  { key: 'outerwear', label: 'Куртка или пальто', prompt: 'a photo of a jacket, a coat or a blazer' },
  { key: 'trousers', label: 'Брюки или джинсы', prompt: 'a photo of a pair of trousers, jeans or leggings' },
  { key: 'shorts', label: 'Шорты', prompt: 'a photo of a pair of shorts' },
  { key: 'skirt', label: 'Юбка', prompt: 'a photo of a skirt' },
  { key: 'jumpsuit', label: 'Комбинезон', prompt: 'a photo of a jumpsuit, a romper or overalls' },
  { key: 'swimwear', label: 'Купальник', prompt: 'a photo of a swimsuit, a bikini or a beach cover-up' },
  { key: 'loungewear', label: 'Домашняя одежда', prompt: 'a photo of loungewear, pajamas or a robe' },
  { key: 'sportswear', label: 'Спортивная одежда', prompt: 'a photo of sportswear or activewear' },
  { key: 'shoes', label: 'Обувь', prompt: 'a photo of a pair of shoes, sneakers or sandals' },
  { key: 'bag', label: 'Сумка', prompt: 'a photo of a handbag, a purse or a backpack' },
  { key: 'jewelry', label: 'Украшение', prompt: 'a photo of jewelry, a ring, a necklace or earrings' },
  { key: 'hat', label: 'Головной убор', prompt: 'a photo of a hat, a cap or a beanie' },
  { key: 'accessory', label: 'Аксессуар', prompt: 'a photo of a fashion accessory, a belt, a scarf or sunglasses' },
];

export const CATEGORY_BY_KEY = Object.fromEntries(CATEGORIES.map(category => [category.key, category]));

// Ordered keyword rules: the first match wins, so specific garments come before generic ones.
const RULES = [
  ['swim', 'swimwear'], ['cover-up', 'swimwear'], ['cover up', 'swimwear'], ['bikini', 'swimwear'], ['tankini', 'swimwear'], ['sarong', 'swimwear'],
  ['dress', 'dress'], ['sundress', 'dress'],
  ['romper', 'jumpsuit'], ['jumpsuit', 'jumpsuit'], ['overall', 'jumpsuit'],
  ['skirt', 'skirt'], ['skort', 'skirt'],
  ['shorts', 'shorts'],
  ['pants', 'trousers'], ['trousers', 'trousers'], ['jeans', 'trousers'], ['leggings', 'trousers'], ['joggers', 'trousers'], ['sweatpants', 'trousers'],
  ['coat', 'outerwear'], ['jacket', 'outerwear'], ['blazer', 'outerwear'], ['shacket', 'outerwear'], ['windbreaker', 'outerwear'], ['vest', 'outerwear'], ['poncho', 'outerwear'], ['kimono', 'outerwear'],
  ['sweater', 'sweater'], ['cardigan', 'sweater'], ['pullover', 'sweater'], ['turtleneck', 'sweater'], ['sweatshirt', 'sweater'], ['hoodie', 'sweater'],
  ['shirt', 'top'], ['blouse', 'top'], ['top', 'top'], ['camisole', 'top'], ['cami', 'top'], ['bodysuit', 'top'], ['bralette', 'top'], ['tank', 'top'], ['tee', 'top'], ['tunic', 'top'], ['polo', 'top'], ['henley', 'top'], ['crop', 'top'], ['two-piece', 'top'], ['outfit', 'top'],
  ['pajama', 'loungewear'], ['lounge', 'loungewear'], ['nightgown', 'loungewear'], ['sleepshirt', 'loungewear'], ['robe', 'loungewear'], ['night', 'loungewear'],
  ['active', 'sportswear'], ['sport', 'sportswear'], ['track', 'sportswear'], ['yoga', 'sportswear'], ['running', 'sportswear'], ['tennis', 'sportswear'], ['athletic', 'sportswear'],
  ['shoe', 'shoes'], ['sandal', 'shoes'], ['sneaker', 'shoes'], ['boot', 'shoes'], ['heel', 'shoes'], ['mule', 'shoes'], ['loafer', 'shoes'], ['flat', 'shoes'],
  ['bag', 'bag'], ['purse', 'bag'], ['wallet', 'bag'], ['backpack', 'bag'], ['pouch', 'bag'], ['satchel', 'bag'],
  ['ring', 'jewelry'], ['earring', 'jewelry'], ['necklace', 'jewelry'], ['bracelet', 'jewelry'], ['jewelry', 'jewelry'], ['brooch', 'jewelry'], ['chain', 'jewelry'], ['pendant', 'jewelry'],
  ['hat', 'hat'], ['cap', 'hat'], ['beanie', 'hat'], ['visor', 'hat'], ['earmuff', 'hat'], ['headband', 'hat'],
  ['belt', 'accessory'], ['scarf', 'accessory'], ['sunglass', 'accessory'], ['sock', 'accessory'], ['glove', 'accessory'], ['keychain', 'accessory'], ['key chain', 'accessory'], ['scrunch', 'accessory'], ['stocking', 'accessory'], ['leg warmer', 'accessory'], ['wig', 'accessory'], ['shapewear', 'accessory'], ['panty', 'accessory'], ['bra', 'accessory'], ['wrap', 'accessory'], ['fabric', 'accessory'],
];

// Maps a free-form product type ("Midi Dress", "Кожаная куртка") to a category key; 'other' when nothing matches.
export function categoryOf(productType) {
  const value = String(productType || '').toLowerCase();
  for (const [needle, key] of RULES) if (value.includes(needle)) return key;
  return 'other';
}

export function categoryLabel(key) {
  return CATEGORY_BY_KEY[key]?.label || 'Другое';
}
