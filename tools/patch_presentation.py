from pathlib import Path
p=Path('app.js'); s=p.read_text()

def rep(old,new):
    global s
    if old not in s:
        raise SystemExit('MISSING: '+old[:100])
    s=s.replace(old,new,1)

rep('const products = {\n', '''const products = {
  sweater: { id: 'sweater', name: 'Свитер OGGI', short: 'Свитер OGGI', price: 75.24, image: 'sweater', category: 'ОДЕЖДА · ПРИМЕР ИЗ ВАЙРФРЕМА', description: 'Тонкий бордовый свитер — спокойный акцент для женского или мужского образа. Сравни предложения и выбери свой размер.', specs: { 'Бренд': 'OGGI', 'Материал': 'Трикотаж', 'Состав': 'Вискоза 70%, полиэстер 30%', 'Цвет': 'Бордовый', 'Размеры': 'XS–XL', 'Сезон': 'Демисезон' }, contain: true, audience: 'women' },
  belt: { id: 'belt', name: 'Кожаный ремень', short: 'Кожаный ремень', price: 70.78, image: 'belt', category: 'АКСЕССУАРЫ · ПРИМЕР ТОВАРА', description: 'Тонкий коричневый ремень с латунной пряжкой. Завершает образ и работает и с брюками, и с платьем.', specs: { 'Материал': 'Кожа', 'Цвет': 'Коричневый', 'Ширина': '2 см', 'Размеры': 'S–L' }, contain: true, audience: 'all' },
  'gray-trousers': { id: 'gray-trousers', name: 'Серые брюки прямого кроя', short: 'Серые брюки', price: 120.90, image: 'gray-trousers', category: 'ОДЕЖДА · ПРИМЕР ТОВАРА', description: 'Графитовые брюки со стрелками и свободной посадкой. База для городского гардероба.', specs: { 'Материал': 'Костюмная ткань', 'Крой': 'Прямой', 'Посадка': 'Средняя', 'Цвет': 'Графитовый', 'Размеры': 'S–XXL' }, contain: true, audience: 'men' },
''')
rep('const looks = {\n', '''const looks = {
  together: { id: 'together', name: 'Вместе в город', image: 'couple', category: 'КАПСУЛА · ДЛЯ НЕЁ И ДЛЯ НЕГО', description: 'Согласованные бордовые акценты, светлые брюки и графит. Готовая идея для пары — или просто двух самостоятельных образов.', items: ['sweater', 'belt', 'gray-trousers'], audience: 'all' },
  mens: { id: 'mens', name: 'Городской ритм', image: 'mens-look', category: 'КАПСУЛА · ДЛЯ НЕГО', description: 'Бордовое поло, серые брюки и кожаный ремень. Спокойная база, которая работает и в офисе, и после него.', items: ['belt', 'gray-trousers'], audience: 'men' },
''')
rep('const galleryItems = [\n', '''const moods = Object.fromEntries(Array.from({ length: 20 }, (_, i) => {
  const id = `mood-${String(i + 1).padStart(2, '0')}`;
  return [id, { id, name: `Настроение дня №${i + 1}`, image: id, audience: 'women' }];
}));
const galleryItems = [
  { id: 'together', type: 'look', filter: 'looks', audience: 'all', title: 'Вместе в город', author: 'capsule edit · для неё и него', ratio: 'tall' },
  { id: 'mood-01', type: 'mood', filter: 'editorial', audience: 'women', title: 'Солёный ветер', author: 'moodboard · из презентации', ratio: 'portrait' },
  { id: 'mens', type: 'look', filter: 'looks', audience: 'men', title: 'Городской ритм', author: 'capsule edit · для него', ratio: 'tall' },
  { id: 'mood-16', type: 'mood', filter: 'editorial', audience: 'women', title: 'Мягкий свет', author: 'moodboard · из презентации', ratio: 'portrait' },
  { id: 'mood-11', type: 'mood', filter: 'editorial', audience: 'women', title: 'Вечерний бокал', author: 'moodboard · из презентации', ratio: 'square' },
  { id: 'mood-06', type: 'mood', filter: 'editorial', audience: 'women', title: 'Немного кружева', author: 'moodboard · из презентации', ratio: 'portrait' },
  { id: 'gray-trousers', type: 'product', filter: 'details', audience: 'men', title: 'Графитовая база', author: 'Perfect trousers · для него', ratio: 'portrait', contain: true },
  { id: 'mood-20', type: 'mood', filter: 'editorial', audience: 'women', title: 'Матча и город', author: 'moodboard · из презентации', ratio: 'portrait' },
''')
for old,new in [
 ("{ id: 'jewelry', type: 'product', filter: 'details',", "{ id: 'jewelry', type: 'product', filter: 'details', audience: 'all',"),
 ("{ id: 'blouse', type: 'product', filter: 'details',", "{ id: 'blouse', type: 'product', filter: 'details', audience: 'women',"),
 ("{ id: 'trousers', type: 'product', filter: 'details',", "{ id: 'trousers', type: 'product', filter: 'details', audience: 'women',"),
 ("{ id: 'nails', type: 'product', filter: 'beauty',", "{ id: 'nails', type: 'product', filter: 'beauty', audience: 'women',"),
 ("{ id: 'evening', type: 'look', filter: 'looks',", "{ id: 'evening', type: 'look', filter: 'looks', audience: 'women',"),
 ("{ id: 'weekend', type: 'look', filter: 'looks',", "{ id: 'weekend', type: 'look', filter: 'looks', audience: 'women',"),
 ("{ id: 'dress-look', lookId: 'dress', type: 'look', filter: 'looks',", "{ id: 'dress-look', lookId: 'dress', type: 'look', filter: 'looks', audience: 'women',"),
 ("{ id: 'dress', type: 'product', filter: 'looks',", "{ id: 'dress', type: 'product', filter: 'looks', audience: 'women',"),
 ("{ id: 'lounge', type: 'product', filter: 'looks',", "{ id: 'lounge', type: 'product', filter: 'looks', audience: 'women',"),
 ('(products[id] || looks[id])', '(products[id] || looks[id] || moods[id])'),
 ('const item = products[button.dataset.id] || looks[button.dataset.id];', 'const item = products[button.dataset.id] || looks[button.dataset.id] || moods[button.dataset.id];'),
 ('if (!products[id] && !looks[id]) return;', 'if (!products[id] && !looks[id] && !moods[id]) return;'),
 ("let activeFilter = 'all';", "let activeFilter = 'all';\nlet activeAudience = 'all';"),
]: rep(old,new)
rep("const filtered = galleryItems.filter(item => activeFilter === 'all' || (activeFilter === 'saved' ? saved.has(item.lookId || item.id) : item.filter === activeFilter));", '''const filtered = galleryItems.filter(item => {
    const categoryMatch = activeFilter === 'all' || (activeFilter === 'saved' ? saved.has(item.lookId || item.id) : item.filter === activeFilter);
    const audience = item.audience || 'women';
    const audienceMatch = activeAudience === 'all' || audience === 'all' || audience === activeAudience;
    return categoryMatch && audienceMatch;
  });''')
rep("const data = item.type === 'look' ? looks[item.lookId || item.id] : products[item.id];", "const data = item.type === 'look' ? looks[item.lookId || item.id] : item.type === 'mood' ? moods[item.id] : products[item.id];")
rep('''content = `<button class="gallery-photo ratio-${item.ratio} ${item.contain ? 'contain-photo' : ''}" data-action="${item.type}" data-id="${data.id}" aria-label="Открыть: ${escapeHTML(data.name)}"><img src="${asset(data.image)}" alt="${escapeHTML(data.name)}" loading="lazy"></button>`;''', '''const photo = `<button class="gallery-photo ratio-${item.ratio} ${item.contain ? 'contain-photo' : ''}" data-action="${item.type}" data-id="${data.id}" aria-label="Открыть: ${escapeHTML(data.name)}"><img src="${asset(data.image)}" alt="${escapeHTML(data.name)}" loading="lazy"></button>`;
        const savePill = `<button class="gallery-save-pill" data-action="favorite" data-id="${data.id}" aria-pressed="${saved.has(data.id)}">${icon('heart')}<span>${saved.has(data.id) ? 'В капсуле' : 'В капсулу'}</span></button>`;
        content = `<div class="gallery-media">${photo}${savePill}</div>`;''')
rep('''const footer = data ? `<div class="gallery-card-footer"><div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.author)}</small></div>${favoriteButton(data.id)}</div>` : '';''', '''const footer = data ? `<div class="gallery-card-footer"><div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.author)}</small><button class="gallery-view" data-action="${item.type}" data-id="${data.id}">Просмотреть ${icon('arrow')}</button></div>${favoriteButton(data.id)}</div>` : '';''')
rep("$$('.filter-bar [data-filter]').forEach(button => {", "$$('[data-audience]').forEach(button => { const active = button.dataset.audience === activeAudience; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });\n  $$('.filter-bar [data-filter]').forEach(button => {")
rep("$$('.saved-count').forEach(el =>", "$$('.gallery-save-pill span').forEach(el => { const id = el.closest('[data-id]').dataset.id; el.textContent = saved.has(id) ? 'В капсуле' : 'В капсулу'; });\n  $$('.saved-count').forEach(el =>")
rep('function openProduct(id) {', '''function setAudience(audience) {
  activeAudience = audience;
  visibleLimit = 8;
  renderGallery();
}

function openMood(id) {
  const mood = moods[id];
  if (!mood) return;
  $('#product-content').innerHTML = `<div class="product-detail"><img class="mood-detail-photo" src="${asset(mood.image)}" alt="${escapeHTML(mood.name)}"><div class="product-detail-copy"><div class="section-index">МУДБОРД · ИЗ ПРЕЗЕНТАЦИИ</div><h2 id="product-title">${escapeHTML(mood.name)}</h2><p class="product-detail-description">Образ для вдохновения. Сохрани настроение в свою капсулу или попробуй найти похожие вещи по фото.</p><div class="product-detail-actions"><button class="button button-wine" data-action="upload">${icon('upload')}Найти похожее</button>${favoriteButton(id)}</div><p class="demo-notice">Изображение из предоставленного мудборда. Товары и цены не привязаны к этому фото.</p></div></div>`;
  openDialog('product-dialog');
  syncFavorites();
}

function openProduct(id) {
  if (compareProducts[id]) { openCompare(id); return; }''')
rep('function setAudience(audience) {', '''const compareProducts = {
  sweater: { title: 'Свитер OGGI', query: 'свитер OGGI бордовый', specs: [['Бренд', 'OGGI'], ['Состав', 'Вискоза 70%, полиэстер 30%'], ['Размеры', 'XS · S · M · L · XL'], ['Цвет', 'Бордовый']], offers: [['Wildberries', 'W', 'purple', 75.24], ['Ozon', 'O', 'blue', 86.78], ['Lamoda', 'L', 'black', 102.03]] },
  belt: { title: 'Кожаный ремень', query: 'ремень кожаный коричневый', specs: [['Материал', 'Кожа'], ['Ширина', '2 см'], ['Размеры', 'S · M · L'], ['Цвет', 'Коричневый']], offers: [['Wildberries', 'W', 'purple', 70.78], ['Ozon', 'O', 'blue', 79.40], ['Lamoda', 'L', 'black', 89.00]] },
  'gray-trousers': { title: 'Серые брюки', query: 'брюки серые прямые со стрелками', specs: [['Крой', 'Прямой'], ['Посадка', 'Средняя'], ['Размеры', 'S · M · L · XL · XXL'], ['Цвет', 'Графитовый']], offers: [['Wildberries', 'W', 'purple', 120.90], ['Ozon', 'O', 'blue', 132.50], ['Lamoda', 'L', 'black', 149.00]] }
};
let selectedOffer = null;

function openCompare(id) {
  const data = compareProducts[id];
  const product = products[id];
  if (!data || !product) return;
  const min = Math.min(...data.offers.map(o => o[3]));
  const max = Math.max(...data.offers.map(o => o[3]));
  $('#compare-content').innerHTML = `<div class="compare-kicker">ПРИМЕР ИЗ ВАЙРФРЕМА · ЦЕНЫ ИЛЛЮСТРАТИВНЫЕ</div><div class="compare-layout"><div class="compare-photo"><img src="${asset('couple')}" alt="Пара в бордовых образах: свитер, ремень и серые брюки"><button class="hotspot hotspot-sweater" data-action="compare" data-id="sweater" aria-pressed="${id === 'sweater'}" aria-label="Показать свитер OGGI">${icon('heart')}</button><button class="hotspot hotspot-belt" data-action="compare" data-id="belt" aria-pressed="${id === 'belt'}" aria-label="Показать кожаный ремень">${icon('heart')}</button><button class="hotspot hotspot-gray-trousers" data-action="compare" data-id="gray-trousers" aria-pressed="${id === 'gray-trousers'}" aria-label="Показать серые брюки">${icon('heart')}</button><span class="compare-photo-label">Нажимай на сердечки, чтобы переключать вещи в образе.</span></div><div class="compare-copy"><div class="compare-product-heading"><img src="${asset(product.image)}" alt=""><div><div class="section-index">НАЙДЕНО ПО ОБРАЗУ</div><h2 id="compare-title">${escapeHTML(data.title)}</h2></div></div><dl class="compare-specs">${data.specs.map(([k, v]) => `<div><dt>${escapeHTML(k)}</dt><dd>${escapeHTML(v)}</dd></div>`).join('')}</dl><div class="compare-query">${icon('search')}<span>Поиск товара: ${escapeHTML(data.query)}</span></div><div class="compare-offers-heading"><h3>Сравниваем предложения</h3><span>Разница до ${money(max - min)}</span></div><div class="compare-offers">${data.offers.map(([name, letter, color, price], i) => `<article class="compare-offer ${i === 0 ? 'best' : ''}"><span class="store-avatar store-${color}">${letter}</span><span class="compare-offer-name">${name}</span><strong>${money(price)}</strong><small>${i === 0 ? 'Лучшая цена в примере' : 'Демо-предложение'}</small><button data-action="offer" data-id="${id}" data-store="${name}">Подробнее ${icon('arrow')}</button></article>`).join('')}</div><div class="compare-actions"><button class="button button-wine" data-action="favorite" data-id="${id}" aria-pressed="${saved.has(id)}">${icon('heart')}<span>${saved.has(id) ? 'В капсуле' : 'Сохранить вещь'}</span></button><button class="button button-outline" data-action="look" data-id="together">Весь образ ${icon('arrow')}</button></div><div class="compare-switcher" role="group" aria-label="Выбрать вещь">${Object.keys(compareProducts).map(key => `<button data-action="compare" data-id="${key}" aria-pressed="${key === id}">${escapeHTML(products[key].short)}</button>`).join('')}</div></div></div><p class="demo-notice">${icon('shield')}Это демонстрация экрана из вайрфрейма. Цены, наличие и переходы в магазины не подключены к реальным каталогам.</p>`;
  const wasOpen = $('#compare-dialog').open;
  openDialog('compare-dialog');
  syncFavorites();
  if (wasOpen) $(`.compare-switcher [data-id="${id}"]`)?.focus({ preventScroll: true });
}

function setAudience(audience) {''')
rep("const ids = selectedSample === 'blouse' ? ['blouse', 'trousers', 'dress'] : ['dress', 'blouse', 'trousers'];", "const ids = selectedSample === 'sweater' ? ['sweater', 'belt', 'gray-trousers'] : selectedSample === 'blouse' ? ['blouse', 'trousers', 'dress'] : ['dress', 'blouse', 'trousers'];")
rep('<small>4 магазина · демо-цены</small>', '<small>${compareProducts[product.id] ? 3 : 4} магазина · демо-цены</small>')
rep("function openAuth() {\n  $('#auth-form-view').hidden = false;\n  $('#auth-success').hidden = true;\n  setAuthMode('register');", "function openAuth(mode = 'register') {\n  $('#auth-form-view').hidden = false;\n  $('#auth-success').hidden = true;\n  setAuthMode(mode);")
rep("$('#account-button').innerHTML = user ? `${escapeHTML(user.name.slice(0, 14))} ${icon('heart')}` : `Вступить ${icon('arrow')}`;", "$('#account-button').innerHTML = user ? `${escapeHTML(user.name.slice(0, 14))} ${icon('heart')}` : `Войти ${icon('arrow')}`;")
rep("$('#account-button').dataset.action = user ? 'account' : 'register';", "$('#account-button').dataset.action = user ? 'account' : 'login';")
rep("'Зарегистрироваться в CAPSULE'", "'Войти в CAPSULE'")
rep("infoReturn = current?.id === 'auth-dialog' ? 'auth-dialog' : null;", "infoReturn = current && ['auth-dialog', 'compare-dialog'].includes(current.id) ? current.id : null;")
rep("} else if (type === 'account' && user) {", '''} else if (type === 'contact') {
    title = 'Связаться с CAPSULE';
    content = `<p>Социальные сети и почта проекта появятся после запуска. Сейчас сайт — демонстрационная версия концепции.</p><p>Пока можно посмотреть, как устроен сервис, и попробовать поиск, сравнение и сохранение находок.</p><button class="button button-wine" data-action="upload">Попробовать поиск ${icon('arrow')}</button>`;
  } else if (type === 'offer' && selectedOffer) {
    const { product, store, price } = selectedOffer;
    title = `${store} · демо-предложение`;
    content = `<p><strong>${escapeHTML(product)}</strong> — ${money(price)}.</p><p>Это иллюстративная цена из макета. Переход в ${escapeHTML(store)} и оформление заказа пока не подключены.</p><p>В рабочей версии здесь будет ссылка на карточку товара в магазине, актуальная цена, наличие и условия доставки.</p><button class="button button-outline" data-close>Вернуться к сравнению</button>`;
  } else if (type === 'brands') {
    title = 'Любимые магазины. Одно место.';
    content = `<p>В концепции CAPSULE вещи можно искать по фото и сравнивать между маркетплейсами и брендами. На витрине показаны примеры названий из презентации.</p><h3>Что планируется</h3><ul><li>Подключение каталогов маркетплейсов и локальных брендов.</li><li>Единая карточка товара с ценой, составом, размерами и отзывами.</li><li>Переход в магазин для покупки.</li></ul><p>Сейчас это демонстрация интерфейса: партнёрские подключения и актуальные каталоги не активны.</p><button class="button button-wine" data-action="compare" data-id="sweater">Посмотреть пример сравнения ${icon('arrow')}</button>`;
  } else if (type === 'faq') {
    title = 'Вопросы и ответы';
    content = `<div class="info-list"><div><strong>Это настоящий поиск по фото?</strong><p>Пока нет. Загрузка работает в браузере, а результаты — заранее подготовленный пример.</p></div><div><strong>Цены актуальные?</strong><p>Нет. Все цены и предложения иллюстративные, чтобы показать интерфейс сравнения.</p></div><div><strong>Можно сохранять образы?</strong><p>Да. Находки хранятся в этом браузере. Демо-профиль тоже локальный.</p></div><div><strong>Есть мужские образы?</strong><p>Да. В ленте есть фильтр «Для него», а в капсулах — мужские и парные образы.</p></div></div>`;
  } else if (type === 'delivery' || type === 'returns') {
    title = type === 'delivery' ? 'Доставка' : 'Возврат';
    content = `<p>CAPSULE — витрина и помощник по выбору, а не магазин. В рабочей версии покупка, доставка и возврат будут оформляться на стороне магазина-партнёра.</p><p>Сейчас сайт работает в деморежиме: заказы не оформляются, поэтому условий доставки и возврата нет.</p><button class="button button-outline" data-action="compare" data-id="sweater">Посмотреть пример товара ${icon('arrow')}</button>`;
  } else if (type === 'sizes') {
    title = 'Размеры';
    content = `<p>В карточках товаров показаны примерные размерные ряды. Перед покупкой сверяйся с таблицей конкретного бренда.</p><div class="info-list"><div><strong>Женские образы</strong><p>Обычно XS–XL. Состав и посадка указаны в характеристиках.</p></div><div><strong>Мужские образы</strong><p>Обычно S–XXL. Обращай внимание на крой и посадку.</p></div></div><p>В деморежиме размерные таблицы брендов не подключены.</p>`;
  } else if (type === 'partners' || type === 'ads' || type === 'integrations') {
    title = type === 'partners' ? 'Стать партнёром' : type === 'ads' ? 'Реклама в CAPSULE' : 'Интеграции и API';
    content = `<p>${type === 'partners' ? 'Бренды и магазины смогут подключать каталоги и получать переходы заинтересованной аудитории.' : type === 'ads' ? 'В концепции предусмотрены нативные подборки и бренд-зоны без навязчивой рекламы.' : 'Планируется подключение каталогов магазинов, цен и наличия через API.'}</p><p>Сейчас это раздел-заглушка для презентации: партнёрская программа, рекламные размещения и API ещё не запущены.</p><button class="button button-outline" data-action="about">О проекте ${icon('arrow')}</button>`;
  } else if (type === 'terms') {
    title = 'Пользовательское соглашение';
    content = `<p>Сайт является демонстрационным прототипом CAPSULE. Он не оформляет заказы, не принимает оплату и не гарантирует актуальность цен.</p><p>Изображения, товары и отзывы используются как иллюстрации концепции. Названия брендов приведены как примеры и не означают партнёрства.</p><p>Демо-профиль и сохранённые находки хранятся только в твоём браузере. Их можно удалить в разделе конфиденциальности.</p>`;
  } else if (type === 'account' && user) {''')
rep("const filter = event.target.closest('[data-filter]');", "const audience = event.target.closest('[data-audience]');\n  if (audience) { setAudience(audience.dataset.audience); return; }\n  const filter = event.target.closest('[data-filter]');")
rep("if (action === 'register') openAuth();", '''if (action === 'register') openAuth('register');
  if (action === 'login') openAuth(user ? 'register' : 'login');
  if (action === 'compare') openCompare(id);
  if (action === 'mood') openMood(id);
  if (action === 'brand-info') openInfo('brands');
  if (action === 'info') openInfo(id);
  if (action === 'contact') openInfo('contact');
  if (action === 'offer') { const offer = compareProducts[id]?.offers.find(o => o[0] === target.dataset.store); if (offer) { selectedOffer = { product: products[id].name, store: offer[0], price: offer[3] }; openInfo('offer'); } }''')
rep("if (action === 'sample-upload') { openUpload(); chooseSample('dress'); }", "if (action === 'sample-upload') { openUpload(); chooseSample('sweater'); }")
rep("if (action === 'similar') { openUpload(); if (products[id] && ['dress', 'blouse'].includes(id)) chooseSample(id); }", "if (action === 'similar') { openUpload(); if (products[id] && ['dress', 'blouse', 'sweater'].includes(id)) chooseSample(id); }")
rep('''const label = $('#product-content [data-action="favorite"] span');
    if (label && looks[id]) label.textContent = saved.has(id) ? 'Образ сохранён' : 'Сохранить капсулу';''', '''const label = $('#product-content [data-action="favorite"] span');
    if (label && looks[id]) label.textContent = saved.has(id) ? 'Образ сохранён' : 'Сохранить капсулу';
    const compareLabel = $('#compare-content [data-action="favorite"] span');
    if (compareLabel) compareLabel.textContent = saved.has(id) ? 'В капсуле' : 'Сохранить вещь';''')
p.write_text(s)
print('patched')
