import './features.js';
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = (name, extra = '') => `<svg class="icon ${extra}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = value => `${value.toFixed(2).replace('.', ',')} BYN`;
const api = async (method, path, body) => {
  const init = { method, credentials: 'same-origin', headers: {} };
  if (body !== undefined) { init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(body); }
  return request(path, init);
};
const apiRaw = (method, path, file) => request(path, { method, credentials: 'same-origin', headers: { 'Content-Type': file.type }, body: file });
async function request(path, init) {
  let res;
  try { res = await fetch(path, init); } catch { throw new Error('Нет связи с сервером. Попробуй позже.'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Что-то пошло не так. Попробуй позже.');
  return data;
}
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const assetUrls = import.meta.glob('/assets/*.webp', { eager: true, query: '?url', import: 'default' });
const asset = name => assetUrls[`/assets/${name}.webp`];
import loaderGifUrl from './assets/capsule-loader.gif?url';
const storage = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(`capsule-${key}`)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(`capsule-${key}`, JSON.stringify(value)); return true; } catch { return false; } },
  remove(key) { try { localStorage.removeItem(`capsule-${key}`); } catch { /* Private browsing may disable storage. */ } }
};

const offers = [
  { name: 'Bellavka', letter: 'M', color: 'yellow', factor: 1 },
  { name: 'Сайт бренда 16:48', letter: '16', color: 'black', factor: 1.02 },
  { name: 'Ramonki', letter: 'R', color: 'blue', factor: 1.021 },
  { name: 'Wildberries', letter: 'W', color: 'purple', factor: 1.08 }
];
const products = {
  skirt: { id: 'skirt', name: 'Юбка атласная с кружевом миди', short: 'Юбка миди', price: 14.60, image: 'dress', category: 'ОДЕЖДА · ПРИМЕР ПОИСКА', description: 'Атласная юбка миди с кружевной отделкой. Пример экрана поиска товара из референса.', specs: { 'Материал': 'Атлас', 'Длина': 'Миди', 'Отделка': 'Кружево', 'Цвет': 'Молочный' }, contain: false, audience: 'women' },
  sweater: { id: 'sweater', name: 'Свитер OGGI', short: 'Свитер OGGI', price: 75.24, image: 'sweater', category: 'ОДЕЖДА · ПРИМЕР ИЗ ВАЙРФРЕМА', description: 'Тонкий бордовый свитер — спокойный акцент для женского или мужского образа. Сравни предложения и выбери свой размер.', specs: { 'Бренд': 'OGGI', 'Материал': 'Трикотаж', 'Состав': 'Вискоза 70%, полиэстер 30%', 'Цвет': 'Бордовый', 'Размеры': 'XS–XL', 'Сезон': 'Демисезон' }, contain: true, audience: 'women' },
  belt: { id: 'belt', name: 'Кожаный ремень', short: 'Кожаный ремень', price: 70.78, image: 'belt', category: 'АКСЕССУАРЫ · ПРИМЕР ТОВАРА', description: 'Тонкий коричневый ремень с латунной пряжкой. Завершает образ и работает и с брюками, и с платьем.', specs: { 'Материал': 'Кожа', 'Цвет': 'Коричневый', 'Ширина': '2 см', 'Размеры': 'S–L' }, contain: true, audience: 'all' },
  'gray-trousers': { id: 'gray-trousers', name: 'Серые брюки прямого кроя', short: 'Серые брюки', price: 120.90, image: 'gray-trousers', category: 'ОДЕЖДА · ПРИМЕР ТОВАРА', description: 'Графитовые брюки со стрелками и свободной посадкой. База для городского гардероба.', specs: { 'Материал': 'Костюмная ткань', 'Крой': 'Прямой', 'Посадка': 'Средняя', 'Цвет': 'Графитовый', 'Размеры': 'S–XXL' }, contain: true, audience: 'men' },
  dress: { id: 'dress', name: 'Коктейльное платье с драпировкой', short: 'То самое чёрное платье', price: 212.74, image: 'dress', category: 'ОДЕЖДА · ПРИМЕР ТОВАРА', description: 'Лаконичный силуэт, мягкая драпировка и посадка по фигуре. Одно платье — столько поводов надеть его снова.', specs: {Material: 'Текстиль', 'Состав': 'Полиэстер 92%, спандекс 8%', 'Сезон': 'Демисезон', 'Цвет': 'Чёрный' }, contain: false },
  blouse: { id: 'blouse', name: 'Блуза с кружевом', short: 'Кружевная блуза', price: 129.90, image: 'blouse', category: 'ОДЕЖДА · ПРИМЕР ТОВАРА', description: 'Полупрозрачное цветочное кружево и свободный силуэт. Носи с брюками на высокой посадке или любимыми джинсами.', specs: { 'Материал': 'Кружево', 'Крой': 'Свободный', 'Сезон': 'Всесезонный', 'Цвет': 'Чёрный' }, contain: true },
  trousers: { id: 'trousers', name: 'Брюки палаццо', short: 'Брюки палаццо', price: 169.00, image: 'trousers', category: 'ОДЕЖДА · ПРИМЕР ТОВАРА', description: 'Широкие брюки с высокой посадкой и защипами. Спокойная база для выразительного верха и любимых аксессуаров.', specs: { 'Материал': 'Костюмная ткань', 'Посадка': 'Высокая', 'Длина': 'Полная', 'Цвет': 'Чёрный' }, contain: true },
  lounge: { id: 'lounge', name: 'Трикотажный костюм', short: 'Когда уют — это стиль', price: 239.00, image: 'lounge', category: 'ОДЕЖДА · ПРИМЕР ТОВАРА', description: 'Мягкий трикотаж, укороченный джемпер и брюки свободного кроя. Комплект для неспешных выходных и долгих прогулок.', specs: { 'Материал': 'Трикотаж', 'В комплекте': 'Джемпер и брюки', 'Сезон': 'Прохладная погода', 'Цвет': 'Графитовый' }, contain: false },
  jewelry: { id: 'jewelry', name: 'Золотистые акценты', short: 'Детали решают', price: 59.90, image: 'jewelry', category: 'АКСЕССУАРЫ · ПРИМЕР ТОВАРА', description: 'Украшения в тёплом золотистом оттенке: немного блеска, который делает даже самый простой образ твоим.', specs: { 'Тип': 'Украшения', 'Оттенок': 'Золотистый', 'Стиль': 'Минимализм', 'Повод': 'Каждый день' }, contain: false },
  nails: { id: 'nails', name: 'Нежный нюдовый маникюр', short: 'Маленькая радость', price: 45.00, image: 'nails', category: 'БЬЮТИ · ИДЕЯ ОБРАЗА', description: 'Молочно-розовая база, миндалевидная форма и деликатный жемчужный акцент. Идея для следующей записи к мастеру.', specs: { 'Форма': 'Миндаль', 'Покрытие': 'Нюдовое', 'Акцент': 'Жемчужный', 'Длина': 'Короткая' }, contain: false, beauty: true }
};
const looks = {
  together: { id: 'together', name: 'Вместе в город', image: 'couple', category: 'КАПСУЛА · ДЛЯ НЕЁ И ДЛЯ НЕГО', description: 'Согласованные бордовые акценты, светлые брюки и графит. Готовая идея для пары — или просто двух самостоятельных образов.', items: ['sweater', 'belt', 'gray-trousers'], audience: 'all' },
  mens: { id: 'mens', name: 'Городской ритм', image: 'mens-look', category: 'КАПСУЛА · ДЛЯ НЕГО', description: 'Бордовое поло, серые брюки и кожаный ремень. Спокойная база, которая работает и в офисе, и после него.', items: ['belt', 'gray-trousers'], audience: 'men' },
  evening: { id: 'evening', name: 'Вечер в городе', image: 'capsule-look', category: 'КАПСУЛА · 3 ВЕЩИ', description: 'Кружево, чёткая линия брюк и немного золота. Образ для ужина, выставки или вечера, который хочется продлить.', items: ['blouse', 'trousers', 'jewelry'] },
  weekend: { id: 'weekend', name: 'Медленное воскресенье', image: 'lounge', category: 'КАПСУЛА · 2 ВЕЩИ', description: 'Мягкий трикотаж и любимые украшения. Когда комфорт не требует компромиссов со стилем.', items: ['lounge', 'jewelry'] },
  dress: { id: 'dress', name: 'Одно платье. Твой вечер.', image: 'dress', category: 'КАПСУЛА · 2 ВЕЩИ', description: 'Чёрное платье и золотистые акценты. Всё, что нужно для красивого выхода.', items: ['dress', 'jewelry'] }
};
const moods = Object.fromEntries(Array.from({ length: 20 }, (_, i) => {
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
  { id: 'evening', type: 'look', filter: 'looks', audience: 'women', title: 'Вечер в городе', author: 'capsule edit · 3 вещи', ratio: 'tall' },
  { id: 'jewelry', type: 'product', filter: 'details', audience: 'all', title: 'Детали решают', author: 'Тёплое золото · аксессуары', ratio: 'square' },
  { id: 'quote-1', type: 'quote', filter: 'editorial', title: 'Стиль начинается с тебя', quote: 'Не как у всех.<br><em>Как у тебя.</em>', ratio: 'quote' },
  { id: 'nails', type: 'product', filter: 'beauty', audience: 'women', title: 'Маленькая радость', author: 'Nude nails · бьюти-идея', ratio: 'portrait' },
  { id: 'weekend', type: 'look', filter: 'looks', audience: 'women', title: 'Медленное воскресенье', author: 'Slow living · 2 вещи', ratio: 'portrait' },
  { id: 'blouse', type: 'product', filter: 'details', audience: 'women', title: 'Немного кружева', author: 'The blouse · одежда', ratio: 'short', contain: true },
  { id: 'mascot', type: 'mascot', filter: 'editorial', title: 'Одобрено маскотом' },
  { id: 'dress-look', lookId: 'dress', type: 'look', filter: 'looks', audience: 'women', title: 'Платье, которое то самое', author: 'Little black dress · 2 вещи', ratio: 'tall' },
  { id: 'trousers', type: 'product', filter: 'details', audience: 'women', title: 'Идеальная база', author: 'Perfect trousers · одежда', ratio: 'portrait', contain: true },
  { id: 'dress', type: 'product', filter: 'looks', audience: 'women', title: 'Планы на вечер', author: 'Dress up · одежда', ratio: 'short' },
  { id: 'quote-2', type: 'quote', filter: 'editorial', title: 'Больше тебя', quote: 'Меньше поисков.<br><em>Больше тебя.</em>', ratio: 'quote' },
  { id: 'lounge', type: 'product', filter: 'looks', audience: 'women', title: 'Уют тоже бывает стильным', author: 'Soft mood · одежда', ratio: 'square' }
];

// Session and saved items live on the server (see server/index.js). Filled by loadSession().
const saved = new Set();
let user = null;
let activeFilter = 'all';
let activeAudience = 'all';
let visibleLimit = 8;
let authMode = 'register';
let toastTimer;
let infoReturn = null;
let selectedPhoto = null;
let selectedFile = null;
let currentResults = [];
let resetToken = new URLSearchParams(location.search).get('reset');
let selectedSample = null;
let searchTimer = null;
let searchBusy = false;
let lastSearch = null;

function showToast(message) {
  const toast = $('#toast');
  clearTimeout(toastTimer);
  const open = $('dialog[open]');
  (open || document.body).append(toast);
  toast.classList.toggle('in-dialog', !!open);
  $('span', toast).textContent = message;
  toast.classList.add('show');
  toastTimer = setTimeout(() => toast.classList.remove('show'), 4600);
}

function resetToast() {
  const toast = $('#toast');
  toast.classList.remove('show', 'in-dialog');
  document.body.append(toast);
}

async function loadSaved() {
  try {
    const data = await api('GET', '/api/saved');
    saved.clear();
    data.ids.forEach(id => saved.add(id));
  } catch { /* Keep the current set; the next action will sync again. */ }
}

async function loadSession() {
  try {
    user = (await api('GET', '/api/me')).user;
  } catch {
    user = null;
  }
  if (user) await loadSaved();
  updateAccount();
  syncFavorites();
  renderGallery();
  if (resetToken) openResetView();
}

async function logout() {
  try { await api('POST', '/api/auth/logout'); } catch { /* Cookie is cleared server-side on the next request. */ }
  user = null;
  saved.clear();
  updateAccount();
  syncFavorites();
  renderGallery();
  closeDialog($('#info-dialog'));
  showToast('Ты вышел из аккаунта. Сохранённое вернётся при входе.');
}

function openResetView() {
  $('#auth-form-view').hidden = true;
  $('#auth-success').hidden = true;
  $('#reset-view').hidden = false;
  $('#auth-dialog').classList.remove('is-success');
  openDialog('auth-dialog');
  $('#reset-password').focus();
}

function openDeleteAccount() {
  if (!user) {
    showToast('На сервере нет аккаунта для удаления.');
    return;
  }
  const content = $('#info-content');
  if (!$('#delete-account-form', content)) {
    content.insertAdjacentHTML('beforeend', `<form id="delete-account-form" class="delete-account-form"><h3>Удалить аккаунт</h3><p>Удалятся аккаунт, сохранённые находки и загруженные фото. Это нельзя отменить.</p><label class="field-label" for="delete-password">Текущий пароль</label><input id="delete-password" type="password" autocomplete="current-password" required minlength="8" maxlength="128"><p class="form-error" id="delete-error" role="alert" hidden></p><button class="button button-wine" type="submit">Удалить аккаунт</button></form>`);
    $('#delete-account-form').addEventListener('submit', async event => {
      event.preventDefault();
      const error = $('#delete-error');
      error.hidden = true;
      try {
        await api('DELETE', '/api/me', { password: $('#delete-password').value });
      } catch (failure) {
        error.textContent = failure.message;
        error.hidden = false;
        return;
      }
      user = null;
      saved.clear();
      updateAccount();
      syncFavorites();
      renderGallery();
      closeDialog($('#info-dialog'));
      showToast('Аккаунт и сохранённые данные удалены.');
    });
  }
  $('#delete-password', content).focus();
}

function openDialog(id) {
  const dialog = document.getElementById(id);
  if (!dialog) return;
  $$('dialog[open]').forEach(other => { if (other !== dialog) other.close(); });
  resetToast();
  closeMobileMenu();
  closeHelper();
  if (!dialog.open) dialog.showModal();
  else $('.modal-close', dialog)?.focus({ preventScroll: true });
  document.body.classList.add('modal-open');
  dialog.scrollTop = 0;
}

function closeDialog(dialog) {
  if (dialog?.open) dialog.close();
}

function syncFavorites() {
  $$('[data-action="favorite"]').forEach(button => {
    const isSaved = saved.has(button.dataset.id);
    const item = products[button.dataset.id] || looks[button.dataset.id] || moods[button.dataset.id];
    button.setAttribute('aria-pressed', String(isSaved));
    button.setAttribute('aria-label', `${isSaved ? 'Убрать из сохранённого' : 'Сохранить'}: ${item?.name || 'находка'}`);
    button.title = isSaved ? 'Убрать из сохранённого' : 'Сохранить находку';
  });
  $$('.gallery-save-pill span').forEach(el => { const id = el.closest('[data-id]').dataset.id; el.textContent = saved.has(id) ? 'В капсуле' : 'В капсулу'; });
  $$('.saved-count').forEach(el => {
    const changed = el.textContent !== String(saved.size);
    el.textContent = saved.size; el.hidden = !saved.size;
    if (changed && saved.size) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
  });
  $$('.filter-saved-count').forEach(el => { el.textContent = saved.size; });
  $('.saved-header').setAttribute('aria-label', `Сохранённые находки: ${saved.size}`);
}

async function toggleFavorite(id) {
  if (!products[id] && !looks[id] && !moods[id]) return;
  if (!user) {
    showToast('Войди в аккаунт, чтобы сохранять находки');
    openAuth('register');
    return;
  }
  const removing = saved.has(id);
  if (removing) saved.delete(id); else saved.add(id);
  syncFavorites();
  if (activeFilter === 'saved') renderGallery();
  try {
    await api(removing ? 'DELETE' : 'PUT', `/api/saved/${encodeURIComponent(id)}`);
    showToast(removing ? 'Находка убрана из сохранённого' : 'Твоя находка сохранена. Ищи её в ♡');
  } catch (error) {
    if (removing) saved.add(id); else saved.delete(id);
    syncFavorites();
    if (activeFilter === 'saved') renderGallery();
    showToast(error.message);
  }
}

function favoriteButton(id, extra = '') {
  return `<button class="icon-button favorite-button ${extra}" data-action="favorite" data-id="${id}" aria-pressed="${saved.has(id)}" aria-label="Сохранить находку">${icon('heart')}</button>`;
}

function renderGallery() {
  const filtered = galleryItems.filter(item => {
    const categoryMatch = activeFilter === 'all' || (activeFilter === 'saved' ? saved.has(item.lookId || item.id) : item.filter === activeFilter);
    const audience = item.audience || 'women';
    const audienceMatch = activeAudience === 'all' || audience === 'all' || audience === activeAudience;
    return categoryMatch && audienceMatch;
  });
  const visible = activeFilter === 'all' ? filtered.slice(0, visibleLimit) : filtered;
  const gallery = $('#gallery');
  if (!visible.length) {
    gallery.innerHTML = `<div class="empty-state">${icon('heart')}<h3>Здесь будут твои находки</h3><p>Нажимай на сердечко у образа или вещи,<br>чтобы собрать немного своего стиля.</p><button class="button button-wine" data-filter="all">За вдохновением ${icon('arrow')}</button></div>`;
  } else {
    gallery.innerHTML = visible.map((item, index) => {
      const data = item.type === 'look' ? looks[item.lookId || item.id] : item.type === 'mood' ? moods[item.id] : products[item.id];
      let content;
      if (item.type === 'quote') {
        content = `<div class="gallery-quote"><span class="quote-star">✧</span><blockquote>${item.quote}</blockquote><span>CAPSULE state of mind</span></div>`;
      } else if (item.type === 'mascot') {
        content = `<div class="gallery-mascot"><img src="${asset('mascot-idea')}" alt="Маскот придумал новый образ" loading="lazy"><span>а что, если это твоё?</span></div>`;
      } else {
        const photo = `<button class="gallery-photo ratio-${item.ratio} ${item.contain ? 'contain-photo' : ''}" data-action="${item.type}" data-id="${data.id}" aria-label="Открыть: ${escapeHTML(data.name)}"><img src="${asset(data.image)}" alt="${escapeHTML(data.name)}" loading="lazy"></button>`;
        const savePill = `<button class="gallery-save-pill" data-action="favorite" data-id="${data.id}" aria-pressed="${saved.has(data.id)}">${icon('heart')}<span>${saved.has(data.id) ? 'В капсуле' : 'В капсулу'}</span></button>`;
        content = `<div class="gallery-media">${photo}${savePill}</div>`;
      }
      const footer = data ? `<div class="gallery-card-footer"><div><strong>${escapeHTML(item.title)}</strong><small>${escapeHTML(item.author)}</small><button class="gallery-view" data-action="${item.type}" data-id="${data.id}">Просмотреть ${icon('arrow')}</button></div>${favoriteButton(data.id)}</div>` : '';
      return `<article class="gallery-card" style="animation-delay:${Math.min(index, 5) * 35}ms">${content}${footer}</article>`;
    }).join('');
  }
  $$('[data-audience]').forEach(button => { const active = button.dataset.audience === activeAudience; button.classList.toggle('active', active); button.setAttribute('aria-pressed', String(active)); });
  $$('.filter-bar [data-filter]').forEach(button => {
    const active = button.dataset.filter === activeFilter;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $('#load-more').hidden = activeFilter !== 'all' || visibleLimit >= filtered.length;
  $('#gallery-count').textContent = activeFilter === 'saved' ? `Сохранено находок: ${visible.length}` : `${visible.length} из ${filtered.length} находок для твоего вдохновения`;
  syncFavorites();
}

function setFilter(filter, scroll = false) {
  if (filter === 'saved' && activeFilter === 'saved') filter = 'all';
  activeFilter = filter;
  visibleLimit = 8;
  renderGallery();
  if (scroll) $('#inspiration').scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth', block: 'start' });
}

const compareProducts = {
  sweater: { title: 'Свитер OGGI', query: 'свитер OGGI бордовый', specs: [['Бренд', 'OGGI'], ['Состав', 'Вискоза 70%, полиэстер 30%'], ['Размеры', 'XS · S · M · L · XL'], ['Цвет', 'Бордовый']], offers: [['Wildberries', 'W', 'purple', 75.24], ['Ozon', 'O', 'blue', 86.78], ['Lamoda', 'L', 'black', 102.03]] },
  belt: { title: 'Кожаный ремень', query: 'ремень кожаный коричневый', specs: [['Материал', 'Кожа'], ['Ширина', '2 см'], ['Размеры', 'S · M · L'], ['Цвет', 'Коричневый']], offers: [['Wildberries', 'W', 'purple', 70.78], ['Ozon', 'O', 'blue', 79.40], ['Lamoda', 'L', 'black', 89.00]] },
  'gray-trousers': { title: 'Серые брюки', query: 'брюки серые прямые со стрелками', specs: [['Крой', 'Прямой'], ['Посадка', 'Средняя'], ['Размеры', 'S · M · L · XL · XXL'], ['Цвет', 'Графитовый']], offers: [['Wildberries', 'W', 'purple', 120.90], ['Ozon', 'O', 'blue', 132.50], ['Lamoda', 'L', 'black', 149.00]] },
  skirt: { title: 'Юбка атласная с кружевом миди', query: 'юбка атласная с кружевом миди', photo: '/assets/compare-skirt-model.jpg', thumbs: [1,2,3,4,5].map(i => `/assets/skirt-offer-${i}.jpg`), specs: [['Материал', 'Атлас'], ['Длина', 'Миди'], ['Отделка', 'Кружево'], ['Цвет', 'Молочный']], offers: [['Магазин 1', '1', 'yellow', 14.60], ['Магазин 2', '2', 'blue', 75.12], ['Магазин 3', '3', 'black', 81.15], ['Магазин 4', '4', 'purple', 157.44], ['Магазин 5', '5', 'yellow', 229.99]] }
};
let selectedOffer = null;

function openCompare(id) {
  const data = compareProducts[id];
  const product = products[id];
  if (!data || !product) return;
  const min = Math.min(...data.offers.map(o => o[3]));
  const max = Math.max(...data.offers.map(o => o[3]));
  const photo = data.photo || asset('couple');
  const isLook = !data.photo;
  const hotspots = isLook ? `<button class="hotspot hotspot-sweater" data-action="compare" data-id="sweater" aria-pressed="${id === 'sweater'}" aria-label="Показать свитер OGGI">${icon('heart')}</button><button class="hotspot hotspot-belt" data-action="compare" data-id="belt" aria-pressed="${id === 'belt'}" aria-label="Показать кожаный ремень">${icon('heart')}</button><button class="hotspot hotspot-gray-trousers" data-action="compare" data-id="gray-trousers" aria-pressed="${id === 'gray-trousers'}" aria-label="Показать серые брюки">${icon('heart')}</button>` : '';
  const hint = isLook ? '<span class="compare-photo-label">Нажимай на сердечки, чтобы переключать вещи в образе.</span>' : '';
  $('#compare-content').innerHTML = `<div class="compare-kicker">ПРИМЕР ИЗ ВАЙРФРЕМА · ЦЕНЫ ИЛЛЮСТРАТИВНЫЕ</div><div class="compare-layout"><div class="compare-photo"><img src="${photo}" alt="${escapeHTML(data.title)}">${hotspots}${hint}</div><div class="compare-copy"><div class="compare-product-heading"><img src="${data.thumbs ? data.thumbs[0] : asset(product.image)}" alt=""><div><div class="section-index">НАЙДЕНО ПО ОБРАЗУ</div><h2 id="compare-title">${escapeHTML(data.title)}</h2></div></div><dl class="compare-specs">${data.specs.map(([k, v]) => `<div><dt>${escapeHTML(k)}</dt><dd>${escapeHTML(v)}</dd></div>`).join('')}</dl><div class="compare-query">${icon('search')}<span>Поиск товара: ${escapeHTML(data.query)}</span></div><div class="compare-offers-heading"><h3>Сравниваем предложения</h3><span>Разница до ${money(max - min)}</span></div><div class="compare-offers">${data.offers.map(([name, letter, color, price], i) => `<article class="compare-offer ${i === 0 ? 'best' : ''}"><span class="store-avatar store-${color}">${letter}</span><span class="compare-offer-name">${escapeHTML(name)}</span><strong>${money(price)}</strong><small>${i === 0 ? 'Лучшая цена в примере' : 'Демо-предложение'}</small><button data-action="offer" data-id="${id}" data-store="${escapeHTML(name)}">Подробнее ${icon('arrow')}</button></article>`).join('')}</div><div class="compare-actions"><button class="button button-wine" data-action="favorite" data-id="${id}" aria-pressed="${saved.has(id)}">${icon('heart')}<span>${saved.has(id) ? 'В капсуле' : 'Сохранить вещь'}</span></button><button class="button button-outline" data-action="look" data-id="together">Весь образ ${icon('arrow')}</button></div><div class="compare-switcher" role="group" aria-label="Выбрать вещь">${Object.keys(compareProducts).map(key => `<button data-action="compare" data-id="${key}" aria-pressed="${key === id}">${escapeHTML(products[key].short)}</button>`).join('')}</div></div></div><p class="demo-notice">${icon('shield')}Это демонстрация экрана из вайрфрейма. Цены, наличие и переходы в магазины не подключены к реальным каталогам.</p>`;
  const wasOpen = $('#compare-dialog').open;
  openDialog('compare-dialog');
  syncFavorites();
  if (wasOpen) $(`.compare-switcher [data-id="${id}"]`)?.focus({ preventScroll: true });
}

function setAudience(audience) {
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
  if (compareProducts[id]) { openCompare(id); return; }
  const product = products[id];
  if (!product) return;
  const productOffers = offers.map(offer => ({ ...offer, price: Math.round(product.price * offer.factor * 100) / 100 })).sort((a, b) => a.price - b.price);
  $('#product-content').innerHTML = `<div class="product-detail"><div class="product-detail-photo ${product.contain ? 'contain' : ''}"><img src="${asset(product.image)}" alt="${escapeHTML(product.name)}"><span>Фото и товар — пример</span></div><div class="product-detail-copy"><div class="section-index">${product.category}</div><h2 id="product-title">${escapeHTML(product.name)}</h2><div class="product-detail-price">от ${money(product.price)}</div><p class="product-detail-description">${escapeHTML(product.description)}</p><dl class="product-detail-specs">${Object.entries(product.specs).map(([key, value]) => `<div><dt>${escapeHTML(key)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('')}</dl><div class="product-detail-actions"><button class="button button-wine" data-action="similar" data-id="${id}">${icon('search')}${product.beauty ? 'Попробовать поиск' : 'Найти похожее'}</button>${favoriteButton(id)}</div><button class="text-link" data-action="look" data-id="${id === 'blouse' || id === 'trousers' ? 'evening' : id === 'lounge' ? 'weekend' : 'dress'}">Посмотреть готовый образ ${icon('arrow')}</button></div></div><h3 class="offer-heading">${product.beauty ? 'Пример стоимости услуги' : 'Сравниваем предложения'}<span>${product.beauty ? 'Цена зависит от мастера' : '4 предложения · демо-цены'}</span></h3>${product.beauty ? '' : `<div class="offer-table">${productOffers.map((offer, index) => `<div class="offer-row ${index === 0 ? 'best' : ''}"><span class="store-avatar store-${offer.color}">${offer.letter}</span><span class="offer-name">${offer.name}</span>${index === 0 ? '<span class="offer-badge">Лучшая цена в примере</span>' : ''}<strong>${money(offer.price)}</strong></div>`).join('')}</div>`}<p class="demo-notice">${icon('shield')}Цены, названия магазинов и характеристики показаны для демонстрации. Это не актуальные предложения и не ссылки на покупку.</p>`;
  openDialog('product-dialog');
  syncFavorites();
}

function openLook(id) {
  const look = looks[id];
  if (!look) return;
  const total = look.items.reduce((sum, item) => sum + products[item].price, 0);
  $('#product-content').innerHTML = `<div class="product-detail"><div class="product-detail-photo"><img src="${asset(look.image)}" alt="${escapeHTML(look.name)}"><span>Собрано с любовью к деталям</span></div><div class="product-detail-copy"><div class="section-index">${look.category}</div><h2 id="product-title">${escapeHTML(look.name)}</h2><p class="product-detail-description">${escapeHTML(look.description)}</p><div class="look-products">${look.items.map(id => { const p = products[id]; return `<button class="look-product" data-action="product" data-id="${id}"><img src="${asset(p.image)}" alt=""><span><strong>${escapeHTML(p.short)}</strong><small>от ${money(p.price)}</small></span>${icon('chevron')}</button>`; }).join('')}</div><div class="look-total"><span>Весь образ — от</span><strong>${money(total)}</strong></div><div class="product-detail-actions"><button class="button button-wine" data-action="favorite" data-id="${id}" aria-pressed="${saved.has(id)}">${icon('heart')}<span>${saved.has(id) ? 'Образ сохранён' : 'Сохранить капсулу'}</span></button></div><button class="text-link" data-action="upload">А что, если найти по фото? ${icon('arrow')}</button></div></div><p class="demo-notice">Иллюстративная капсула. Изображения созданы для макета, цены являются примером.</p>`;
  openDialog('product-dialog');
  syncFavorites();
  const saveText = $('#product-content [data-action="favorite"] span');
  if (saveText) saveText.textContent = saved.has(id) ? 'Образ сохранён' : 'Сохранить капсулу';
}

function updateAccount() {
  window.dispatchEvent(new Event('capsule:session'));
  $('#account-button').innerHTML = user ? `${escapeHTML(user.name.slice(0, 14))} ${icon('heart')}` : `Войти`;
  $('#account-button').dataset.action = user ? 'account' : 'login';
  $('#account-button').setAttribute('aria-label', user ? `Аккаунт: ${user.name}` : 'Войти в CAPSULE');
  document.querySelectorAll('.footer-login').forEach(b => { b.style.display = user ? 'none' : ''; });
}

function setAuthMode(mode) {
  authMode = mode;
  $('#auth-form').reset();
  $('#auth-error').hidden = true;
  $('#auth-title').textContent = mode === 'register' ? 'Регистрация' : 'С возвращением';
  $('.auth-submit span').textContent = mode === 'register' ? 'Зарегистрироваться' : 'Войти';
  $('#auth-switch').textContent = mode === 'register' ? 'У меня уже есть аккаунт' : 'Хочу создать аккаунт';
  $('#auth-forgot').hidden = mode !== 'login';
  $('#auth-password').autocomplete = mode === 'register' ? 'new-password' : 'current-password';
  $('#auth-password').placeholder = mode === 'register' ? 'Придумайте пароль (Password)' : 'Ваш пароль (Password)';
  $('#consent-label').hidden = mode !== 'register';
  $('#auth-consent').required = mode === 'register';
  $('#auth-consent').checked = false;
  $('#auth-password').type = 'password';
  $('.password-toggle').setAttribute('aria-pressed', 'false');
  $('.password-toggle').setAttribute('aria-label', 'Показать пароль');
}

function openAuth(mode = 'register') {
  $('#auth-dialog').classList.remove('is-success');
  $('#auth-form-view').hidden = false;
  $('#auth-success').hidden = true;
  setAuthMode(mode);
  openDialog('auth-dialog');
}

async function submitAuth(event) {
  event.preventDefault();
  const email = $('#auth-email').value.trim().toLowerCase();
  const password = $('#auth-password').value;
  const error = $('#auth-error');
  error.hidden = true;
  if (password.length < 8) {
    error.textContent = 'Пароль должен содержать не менее 8 символов.';
    error.hidden = false;
    $('#auth-password').focus();
    return;
  }
  const submit = $('.auth-submit');
  submit.disabled = true;
  try {
    const data = authMode === 'register'
      ? await api('POST', '/api/auth/register', { email, password, consent: $('#auth-consent').checked })
      : await api('POST', '/api/auth/login', { email, password });
    user = data.user;
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
    $('#auth-password').focus();
    return;
  } finally {
    submit.disabled = false;
  }
  await loadSaved();
  const name = user.name;
  $('#auth-password').value = '';
  $('#auth-form').reset();
  updateAccount();
  syncFavorites();
  renderGallery();
  $('#auth-form-view').hidden = true;
  $('#auth-dialog').classList.add('is-success');
  $('#auth-success').hidden = false;
  $('#auth-success-text').textContent = `${name}, пусть здесь будет всё, что тебе нравится.`;
  $('#auth-success .demo-notice').textContent = 'Аккаунт готов. Сохранённые находки теперь доступны на любом устройстве.';
  $('#auth-dialog').setAttribute('aria-labelledby', 'auth-success-title');
  $('#auth-success h2').id = 'auth-success-title';
  $('#auth-success .button').focus();
}

async function requestPasswordReset() {
  const error = $('#auth-error');
  const email = $('#auth-email').value.trim().toLowerCase();
  error.hidden = true;
  if (!email) {
    error.textContent = 'Введи почту, на которую зарегистрирован аккаунт.';
    error.hidden = false;
    $('#auth-email').focus();
    return;
  }
  try {
    await api('POST', '/api/auth/forgot', { email });
    error.textContent = 'Если аккаунт с такой почтой есть, мы отправили ссылку для нового пароля.';
  } catch (failure) {
    error.textContent = failure.message;
  }
  error.hidden = false;
}

async function submitNewPassword(event) {
  event.preventDefault();
  const error = $('#reset-error');
  const password = $('#reset-password').value;
  error.hidden = true;
  if (password.length < 8) {
    error.textContent = 'Пароль должен содержать не менее 8 символов.';
    error.hidden = false;
    return;
  }
  try {
    await api('POST', '/api/auth/reset', { token: resetToken, password });
    resetToken = null;
    history.replaceState(null, '', location.pathname);
    $('#reset-form').reset();
    $('#reset-view').hidden = true;
    $('#auth-form-view').hidden = false;
    setAuthMode('login');
    $('#auth-error').textContent = 'Пароль обновлён. Войди с новым паролем.';
    $('#auth-error').hidden = false;
    $('#auth-email').focus();
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  }
}

function openInfo(type) {
  const current = $('dialog[open]');
  infoReturn = current && ['auth-dialog', 'compare-dialog'].includes(current.id) ? current.id : null;
  let title = '';
  let content = '';
  if (type === 'privacy') {
    title = 'Политика конфиденциальности';
    content = `<p><strong>CAPSULE — демонстрационный проект и информационный посредник.</strong> Мы не продаём товары, не принимаем оплату, не оформляем заказы и не являемся стороной сделок с магазинами или маркетплейсами.</p><p>Полная официальная политика описывает состав данных, цели обработки, локальное хранение, права пользователя, ограничения ответственности и порядок удаления данных.</p><p><a class="button button-outline" href="/privacy.html" target="_blank" rel="noopener">Открыть полную политику</a></p><h3>Что хранится на сервере</h3><ul><li>Имя и почта аккаунта; пароль хранится только в виде хеша (bcrypt).</li><li>Список сохранённых образов и вещей.</li><li>Загруженные фото (до 30 штук, не дольше 30 дней).</li><li>Сессия входа в виде хеша, срок действия 30 дней.</li></ul><h3>Что происходит с фото</h3><p>Фото, которое ты загружаешь, сохраняется на сервере CAPSULE и доступно только тебе. Оно удаляется через 30 дней или сразу, если удалишь его или аккаунт. Распознавание не подключено: результаты поиска — заранее подготовленная подборка.</p><h3>Как удалить данные</h3><p>Нажми ниже, чтобы удалить аккаунт, сохранённые находки и загруженные фото. Для подтверждения понадобится пароль.</p><button class="button button-outline" data-action="clear-data">Удалить мои данные ${icon('shield')}</button>`;
  } else if (type === 'about') {
    title = 'Про стиль. И про тебя.';
    content = `<p>CAPSULE — концепт сервиса, в котором любимая вещь находится по фото, предложения магазинов собираются в одном экране, а готовые образы помогают увидеть новые сочетания.</p><h3>Что уже можно попробовать</h3><ul><li>Адаптивный сайт на телефоне и компьютере.</li><li>Демонстрационную загрузку фото и подборку товаров.</li><li>Карточки товаров, сравнение цен и готовые капсулы.</li><li>Сохранение находок в аккаунте.</li></ul><p>Логотип и фавикон созданы на основе предоставленного изображения. Маскот и фотографии одежды — иллюстрации к концепту.</p><p>Для запуска настоящего сервиса понадобятся сервер, авторизация, подключение каталогов магазинов и поиск по изображениям.</p>`;
  } else if (type === 'contact') {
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
    content = `<div class="info-list"><div><strong>Это настоящий поиск по фото?</strong><p>Пока нет. Фото сохраняется в аккаунте, а результаты — заранее подготовленный пример.</p></div><div><strong>Цены актуальные?</strong><p>Нет. Все цены и предложения иллюстративные, чтобы показать интерфейс сравнения.</p></div><div><strong>Можно сохранять образы?</strong><p>Да. Находки хранятся в твоём аккаунте на сервере CAPSULE, поэтому доступны после входа с любого устройства.</p></div><div><strong>Есть мужские образы?</strong><p>Да. В ленте есть фильтр «Для него», а в капсулах — мужские и парные образы.</p></div></div>`;
  } else if (type === 'delivery' || type === 'returns') {
    title = 'Доставка и возврат';
    content = `<p>CAPSULE — витрина и помощник по выбору, а не магазин. В рабочей версии покупка, доставка и возврат будут оформляться на стороне магазина-партнёра.</p><button class="button button-outline" data-action="compare" data-id="sweater">Посмотреть пример товара ${icon('arrow')}</button>`;
  } else if (type === 'sizes') {
    title = 'Размеры';
    content = `<p>В карточках товаров показаны примерные размерные ряды. Перед покупкой сверяйся с таблицей конкретного бренда.</p><div class="info-list"><div><strong>Женские образы</strong><p>Обычно XS–XL. Состав и посадка указаны в характеристиках.</p></div><div><strong>Мужские образы</strong><p>Обычно S–XXL. Обращай внимание на крой и посадку.</p></div></div><p>В деморежиме размерные таблицы брендов не подключены.</p>`;
  } else if (type === 'partners' || type === 'ads' || type === 'integrations') {
    title = type === 'partners' ? 'Стать партнёром' : type === 'ads' ? 'Реклама в CAPSULE' : 'Интеграции и API';
    content = `<p>${type === 'partners' ? 'Бренды и магазины смогут подключать каталоги и получать переходы заинтересованной аудитории.' : type === 'ads' ? 'Реклама в Capsule работает на основе бесшовной интеграции вашего контента в интерактивную визуальную ленту платформы. Вы предоставляете эстетичные фотографии своих коллекций, на которых наши специалисты отмечают конкретные элементы одежды (например, брюки, свитер или аксессуары). Когда пользователь кликает по интерактивному тегу на фото, он мгновенно видит актуальную стоимость вещи и перенаправляется по прямой ссылке на ваш сайт или в профиль для быстрого оформления покупки. Это полностью исключает навязчивые баннеры, превращая рекламу в естественную и полезную рекомендацию.' : 'Планируется подключение каталогов магазинов, цен и наличия через API.'}</p>${type === 'partners' ? '<div class="footer-socials" style="margin:18px 0"><a href="https://instagram.com" target="_blank" rel="noopener" aria-label="Instagram"><svg class="icon" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.8"/></svg></a><a href="https://www.tiktok.com" target="_blank" rel="noopener" aria-label="TikTok"><svg class="icon" viewBox="0 0 24 24"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.8 2.4 4.5 5 4.8"/></svg></a><a href="mailto:hello@capsule.by" aria-label="Почта"><svg class="icon" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg></a></div>' : ''}
    <button class="button button-outline" data-action="about">О проекте ${icon('arrow')}</button>`;
  } else if (type === 'terms') {
    title = 'Пользовательское соглашение';
    content = `<p><strong>CAPSULE — демонстрационный прототип и информационный посредник.</strong> Сайт не продаёт товары, не принимает оплату, не оформляет заказы и не гарантирует актуальность цен, наличия или условий магазинов.</p><p>Изображения, товары, цены и отзывы используются как иллюстрации концепции. Названия брендов приведены как примеры и не означают партнёрства. Сделки с магазинами и маркетплейсами совершаются без участия CAPSULE.</p><p><a class="button button-outline" href="/terms.html" target="_blank" rel="noopener">Открыть полное соглашение</a></p><p>Аккаунт, сохранённые находки и загруженные фото хранятся на сервере CAPSULE. Их можно удалить в разделе конфиденциальности.</p>`;
  } else if (type === 'account' && user) {
    title = 'Твоя маленькая капсула';
    content = `<div class="account-summary"><img src="${asset('mascot-cool')}" alt="Маскот CAPSULE"><div><strong>${escapeHTML(user.name)}</strong><small>${escapeHTML(user.email)}</small><small>Сохранено находок: ${saved.size}</small></div></div><p>Здесь живут образы, которые тебе понравились. Возвращайся к ним, когда захочется немного вдохновения.</p><div class="account-actions"><button class="button button-wine" data-action="saved">Мои находки ${icon('heart')}</button><button class="button button-outline" data-action="logout">Выйти из аккаунта</button></div><p class="demo-notice">Аккаунт и находки хранятся на сервере CAPSULE. Пароль в виде хеша.</p>`;
  }
  $('#info-title').textContent = title;
  $('#info-content').innerHTML = content;
  if (type === 'account' && user && window.capsuleRewards) window.capsuleRewards.mount($('#info-content'));
  openDialog('info-dialog');
}

function clearUpload() {
  document.querySelectorAll('.fit-ai-status').forEach(el => { el.textContent = ''; });
  if (selectedPhoto?.url) URL.revokeObjectURL(selectedPhoto.url);
  selectedPhoto = null;
  selectedFile = null;
  selectedSample = null;
  $('#photo-input').value = '';
  $('#upload-preview').hidden = true;
  $('#upload-placeholder').hidden = false;
  $('#drop-zone').classList.remove('has-photo');
  $('#preview-image').removeAttribute('src');
  $('#search-photo').disabled = true;
  $('#upload-error').hidden = true;
  $$('[data-sample]').forEach(button => button.classList.remove('selected'));
}

function resetUpload() {
  clearTimeout(searchTimer);
  searchBusy = false;
  clearUpload();
  $('#upload-start').hidden = false;
  $('#upload-results').hidden = true;
  $('#search-photo').innerHTML = `${icon('search')}<span>Найти похожие вещи</span>`;
  $('#upload-dialog').setAttribute('aria-labelledby', 'upload-title');
}

function openUpload() {
  resetUpload();
  openDialog('upload-dialog');
}

function chooseSample(id) {
  const product = products[id] || products.dress;
  clearUpload();
  selectedSample = product.id;
  selectedPhoto = { url: asset(product.image), name: product.name, sample: true };
  $('#preview-image').src = selectedPhoto.url;
  $('#preview-filename').textContent = `Пример: ${product.name}`;
  $('#upload-placeholder').hidden = true;
  $('#upload-preview').hidden = false;
  $('#drop-zone').classList.add('has-photo');
  $('#search-photo').disabled = false;
  $$('[data-sample]').forEach(button => button.classList.toggle('selected', button.dataset.sample === id));
}

function acceptPhoto(file) {
  if (!file) return;
  const error = $('#upload-error');
  error.hidden = true;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    error.textContent = 'Выбери изображение в формате JPG, PNG или WebP.';
    error.hidden = false;
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    error.textContent = 'Фото больше 10 МБ. Выбери файл поменьше.';
    error.hidden = false;
    return;
  }
  if (file.size === 0) {
    error.textContent = 'Этот файл пуст. Попробуй другое фото.';
    error.hidden = false;
    return;
  }
  clearUpload();
  const url = URL.createObjectURL(file);
  const testImage = new Image();
  testImage.onload = () => {
    if ($('#upload-dialog').open && !searchBusy) {
      selectedPhoto = { url, name: file.name, sample: false };
      selectedFile = file;
      document.dispatchEvent(new CustomEvent('capsule:photo', { detail: { url, sample: false } }));
      $('#preview-image').src = url;
      $('#preview-filename').textContent = file.name;
      $('#upload-placeholder').hidden = true;
      $('#upload-preview').hidden = false;
      $('#drop-zone').classList.add('has-photo');
      $('#search-photo').disabled = false;
    } else URL.revokeObjectURL(url);
  };
  testImage.onerror = () => {
    URL.revokeObjectURL(url);
    error.textContent = 'Не удалось прочитать изображение. Попробуй другой файл.';
    error.hidden = false;
  };
  testImage.src = url;
}

async function startSearch() {
  if (!selectedPhoto || searchBusy) return;
  const error = $('#upload-error');
  error.hidden = true;
  if (!selectedPhoto.sample && !user) {
    showToast('Войди в аккаунт, чтобы искать по своему фото. Фото сохранится только в нём.');
    openAuth('register');
    return;
  }
  searchBusy = true;
  lastSearch = { ...selectedPhoto };
  const startedAt = Date.now();
  $('#search-photo').disabled = true;
  $('#search-photo').innerHTML = `<img class="loader-gif" src="${loaderGifUrl}" alt="" aria-hidden="true"><span>Собираем подборку…</span>`;
  let results;
  try {
    if (lastSearch.sample) {
      results = (await api('POST', '/api/search', { sampleId: selectedSample })).results;
    } else {
      const uploaded = await apiRaw('POST', '/api/photos', selectedFile);
      results = (await api('POST', '/api/search', { photoId: uploaded.id })).results;
      document.dispatchEvent(new CustomEvent('capsule:photo-saved', { detail: { id: uploaded.id } }));
    }
  } catch (failure) {
    searchBusy = false;
    $('#search-photo').disabled = false;
    $('#search-photo').innerHTML = `${icon('search')}<span>Найти похожие вещи</span>`;
    error.textContent = failure.message;
    error.hidden = false;
    return;
  }
  await wait(Math.max(0, 900 - (Date.now() - startedAt)));
  searchBusy = false;
  $('#search-photo').disabled = false;
  $('#search-photo').innerHTML = `${icon('search')}<span>Найти похожие вещи</span>`;
  if (!$('#upload-dialog').open) return;
  currentResults = results;
  document.dispatchEvent(new CustomEvent('capsule:search', { detail: { count: results.length } }));
  $('#upload-start').hidden = true;
  $('#upload-results').hidden = false;
  $('#upload-results h2').id = 'results-title';
  $('#upload-dialog').setAttribute('aria-labelledby', 'results-title');
  $('#result-source-image').src = lastSearch.url;
  $('#search-result-heading').textContent = lastSearch.sample ? `Вдохновились: ${products[selectedSample]?.short || 'твоим фото'}` : 'Твоё фото + наша демо-подборка';
  $('#search-result-description').textContent = lastSearch.sample ? 'Показываем, как могла бы выглядеть выдача поиска.' : 'Фото сохранено в твоём аккаунте. Распознавание не подключено: ниже пример готовой подборки, а не совпадения с изображением.';
  renderSearchResults();
  $('#upload-dialog').scrollTop = 0;
  $('#new-search').focus({ preventScroll: true });
}

function renderSearchResults() {
  const resultProducts = currentResults.map(id => products[id]).filter(Boolean);
  if ($('#result-sort').value === 'price') resultProducts.sort((a, b) => a.price - b.price);
  $('#search-results').innerHTML = resultProducts.map(product => `<article class="result-card"><button class="result-image ${product.contain ? 'contain' : ''}" data-action="product" data-id="${product.id}" aria-label="Подробнее: ${escapeHTML(product.name)}"><img src="${asset(product.image)}" alt="${escapeHTML(product.name)}"></button><div class="result-info"><h3>${escapeHTML(product.name)}</h3><strong>от ${money(product.price)}</strong><small>${compareProducts[product.id] ? 3 : 4} магазина · демо-цены</small><div class="result-bottom"><button class="text-link" data-action="product" data-id="${product.id}">Сравнить ${icon('arrow')}</button>${favoriteButton(product.id)}</div></div></article>`).join('');
  syncFavorites();
}

function closeMobileMenu() {
  $('#mobile-nav').hidden = true;
  $('.menu-toggle').setAttribute('aria-expanded', 'false');
  $('.menu-toggle').setAttribute('aria-label', 'Открыть меню');
}
function closeHelper() {
  $('#helper-popover').hidden = true;
  $('#helper-toggle').setAttribute('aria-expanded', 'false');
}

const phonePrices = $('#phone-panel').innerHTML;
function setPhoneTab(name, focus = false) {
  const tabs = $$('[data-phone-tab]');
  tabs.forEach(tab => { const active = tab.dataset.phoneTab === name; tab.setAttribute('aria-selected', String(active)); tab.tabIndex = active ? 0 : -1; if (active && focus) tab.focus(); });
  const panel = $('#phone-panel');
  panel.setAttribute('aria-labelledby', `tab-${name}`);
  if (name === 'prices') {
    panel.innerHTML = phonePrices;
    $$('.store-row', panel).forEach(row => { row.setAttribute('role', 'button'); row.tabIndex = 0; row.setAttribute('aria-label', `Сравнить предложения: ${row.children[1].textContent}`); });
  }
  if (name === 'details') panel.innerHTML = '<div class="phone-details"><dl><div><dt>Материал</dt><dd>Текстиль</dd></div><div><dt>Состав</dt><dd>Полиэстер 92%</dd></div><div><dt>Сезон</dt><dd>Демисезон</dd></div><div><dt>Страна бренда</dt><dd>Беларусь</dd></div></dl></div>';
  if (name === 'reviews') panel.innerHTML = '<div class="phone-review"><div class="stars">★★★★★</div><strong>Анна · пример отзыва</strong><p>«Платье очень классное, качественное, сидит идеально!»</p></div>';
}

// Delegated controls also work for dynamically rendered cards.
document.addEventListener('click', event => {
  const close = event.target.closest('[data-close]');
  if (close) { closeDialog(close.closest('dialog')); return; }
  const storeRow = event.target.closest('.store-row');
  if (storeRow) { openProduct('dress'); return; }
  const audience = event.target.closest('[data-audience]');
  if (audience) { setAudience(audience.dataset.audience); return; }
  const filter = event.target.closest('[data-filter]');
  if (filter) { setFilter(filter.dataset.filter); return; }
  const sample = event.target.closest('[data-sample]');
  if (sample) { chooseSample(sample.dataset.sample); return; }
  const social = event.target.closest('[data-social]');
  if (social) { showToast(`Вход через ${social.dataset.social} пока не подключён. Войди или зарегистрируйся по почте.`); return; }
  const tab = event.target.closest('[data-phone-tab]');
  if (tab) { setPhoneTab(tab.dataset.phoneTab); return; }
  const target = event.target.closest('[data-action]');
  if (!target) return;
  const { action, id } = target.dataset;
  if (action === 'favorite') {
    const wasSaved = saved.has(id);
    toggleFavorite(id);
    if (!wasSaved && saved.has(id)) burstHearts(target);
    const label = $('#product-content [data-action="favorite"] span');
    if (label && looks[id]) label.textContent = saved.has(id) ? 'Образ сохранён' : 'Сохранить капсулу';
    const compareLabel = $('#compare-content .compare-actions [data-action="favorite"] span');
    if (compareLabel) compareLabel.textContent = saved.has(id) ? 'В капсуле' : 'Сохранить вещь';
  }
  if (action === 'register') openAuth('register');
  if (action === 'login') openAuth(user ? 'register' : 'login');
  if (action === 'compare') openCompare(id);
  if (action === 'mood') openMood(id);
  if (action === 'brand-info') openInfo('brands');
  if (action === 'info') openInfo(id);
  if (action === 'contact') openInfo('contact');
  if (action === 'offer') { const offer = compareProducts[id]?.offers.find(o => o[0] === target.dataset.store); if (offer) { selectedOffer = { product: products[id].name, store: offer[0], price: offer[3] }; openInfo('offer'); } }
  if (action === 'product') openProduct(id);
  if (action === 'look') openLook(id);
  if (action === 'upload') openUpload();
  if (action === 'sample-upload') { openUpload(); chooseSample('sweater'); }
  if (action === 'similar') { openUpload(); if (products[id] && ['dress', 'blouse', 'sweater'].includes(id)) chooseSample(id); }
  if (action === 'saved') { $$('dialog[open]').forEach(closeDialog); setFilter('saved', true); }
  if (action === 'scroll-capsules') $('#capsules').scrollIntoView({ behavior: 'smooth' });
  if (['privacy', 'about', 'account'].includes(action)) openInfo(action);
  if (action === 'logout') logout();
  if (action === 'clear-data') openDeleteAccount();
});

$$('dialog').forEach(dialog => {
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog(dialog);
  });
  dialog.addEventListener('close', () => {
    if (dialog.id === 'upload-dialog') {
      clearTimeout(searchTimer);
      searchBusy = false;
      if (selectedPhoto?.url && !selectedPhoto.sample) URL.revokeObjectURL(selectedPhoto.url);
    }
    if (dialog.id === 'auth-dialog') {
      // Preserve an in-progress form when the privacy notice temporarily replaces it.
      if (infoReturn !== 'auth-dialog') $('#auth-password').value = '';
      dialog.setAttribute('aria-labelledby', 'auth-title');
    }
    queueMicrotask(() => {
      if (!$('dialog[open]')) {
        document.body.classList.remove('modal-open');
        resetToast();
        if (dialog.id === 'info-dialog' && infoReturn) { const next = infoReturn; infoReturn = null; openDialog(next); }
      }
    });
  });
});

$('#consent-label [data-action="privacy"]').addEventListener('click', event => event.preventDefault());
$('#auth-form').addEventListener('submit', submitAuth);
$('#auth-forgot').addEventListener('click', requestPasswordReset);
$('#reset-form').addEventListener('submit', submitNewPassword);
$('#auth-switch').addEventListener('click', () => { setAuthMode(authMode === 'register' ? 'login' : 'register'); $('#auth-email').focus(); });
$('.password-toggle').addEventListener('click', event => {
  const button = event.currentTarget;
  const show = $('#auth-password').type === 'password';
  $('#auth-password').type = show ? 'text' : 'password';
  button.setAttribute('aria-pressed', String(show));
  button.setAttribute('aria-label', show ? 'Скрыть пароль' : 'Показать пароль');
});
$('#load-more').addEventListener('click', () => {
  const previous = visibleLimit;
  visibleLimit += 4;
  renderGallery();
  const firstNew = $$('#gallery .gallery-photo')[Math.min(previous, $$('#gallery .gallery-photo').length - 1)];
  firstNew?.focus({ preventScroll: true });
});
$('.menu-toggle').addEventListener('click', () => {
  const open = $('#mobile-nav').hidden;
  $('#mobile-nav').hidden = !open;
  $('.menu-toggle').setAttribute('aria-expanded', String(open));
  $('.menu-toggle').setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
});
$$('#mobile-nav a').forEach(link => link.addEventListener('click', closeMobileMenu));
// The mascot opens the support chat directly (the hint popover is no longer shown on click).
$('#helper-toggle').addEventListener('click', () => {
  document.dispatchEvent(new CustomEvent('capsule:open-support'));
});
$('.helper-close').addEventListener('click', closeHelper);
document.addEventListener('click', event => { if (!event.target.closest('#helper-toggle, #helper-popover')) closeHelper(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') { closeMobileMenu(); closeHelper(); }
  if ((event.key === 'Enter' || event.key === ' ') && event.target.closest('.store-row')) { event.preventDefault(); openProduct('dress'); }
});

$('#choose-photo').addEventListener('click', () => $('#photo-input').click());
$('#photo-input').addEventListener('change', event => acceptPhoto(event.target.files[0]));
$('#remove-photo').addEventListener('click', clearUpload);
$('#search-photo').addEventListener('click', startSearch);
$('#new-search').addEventListener('click', () => { resetUpload(); $('#choose-photo').focus(); });
$('#result-sort').addEventListener('change', renderSearchResults);
const dropZone = $('#drop-zone');
['dragenter', 'dragover'].forEach(type => dropZone.addEventListener(type, event => { event.preventDefault(); if (!searchBusy) dropZone.classList.add('drag-over'); }));
['dragleave', 'drop'].forEach(type => dropZone.addEventListener(type, event => { event.preventDefault(); dropZone.classList.remove('drag-over'); }));
dropZone.addEventListener('drop', event => { if (!searchBusy) acceptPhoto(event.dataTransfer.files[0]); });
// Prevent an accidentally dropped image from navigating away from the page.
window.addEventListener('dragover', event => { if (event.dataTransfer?.types.includes('Files')) event.preventDefault(); });
window.addEventListener('drop', event => { if (event.dataTransfer?.types.includes('Files')) event.preventDefault(); });

$('.phone-tabs')?.addEventListener('keydown', event => {
  if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
  event.preventDefault();
  const tabs = $$('[data-phone-tab]');
  const index = tabs.indexOf(document.activeElement);
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
  setPhoneTab(tabs[next].dataset.phoneTab, true);
});
$$('.store-row').forEach(row => { row.setAttribute('role', 'button'); row.tabIndex = 0; row.setAttribute('aria-label', `Сравнить предложения: ${row.children[1].textContent}`); });

if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } }), { threshold: 0.08 });
  $$('.reveal').forEach(el => { el.classList.add('reveal-ready'); observer.observe(el); });
}
window.addEventListener('pagehide', () => { if (selectedPhoto?.url && !selectedPhoto.sample) URL.revokeObjectURL(selectedPhoto.url); });

// --- Motion layer ---
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function burstHearts(origin) {
  if (reduceMotion || !origin) return;
  const rect = origin.getBoundingClientRect();
  const host = document.createElement('div');
  host.className = 'heart-burst';
  host.style.left = `${rect.left + rect.width / 2}px`;
  host.style.top = `${rect.top + rect.height / 2}px`;
  for (let i = 0; i < 6; i++) {
    const heart = document.createElement('span');
    heart.textContent = '♥';
    const angle = (Math.PI * 2 * i) / 6 + Math.random() * 0.6;
    const dist = 26 + Math.random() * 26;
    heart.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
    heart.style.setProperty('--dy', `${Math.sin(angle) * dist - 18}px`);
    heart.style.setProperty('--rot', `${(Math.random() - 0.5) * 70}deg`);
    heart.style.animationDelay = `${i * 22}ms`;
    host.append(heart);
  }
  ($('dialog[open]') || document.body).append(host);
  if ($('dialog[open]')) { host.style.position = 'fixed'; }
  setTimeout(() => host.remove(), 1100);
}

const progressBar = document.createElement('div');
progressBar.className = 'scroll-progress';
progressBar.setAttribute('aria-hidden', 'true');
document.body.prepend(progressBar);
const siteHeader = $('.site-header');
const heroNewsprint = $('.hero-newsprint');
let scrollTicking = false;
function updateScrollFx() {
  scrollTicking = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  progressBar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  siteHeader.classList.toggle('scrolled', scrollY > 12);
  if (!reduceMotion && heroNewsprint && scrollY < innerHeight) heroNewsprint.style.transform = `translateY(${Math.min(50, scrollY * 0.1)}px)`;
}
addEventListener('scroll', () => { if (!scrollTicking) { scrollTicking = true; requestAnimationFrame(updateScrollFx); } }, { passive: true });
updateScrollFx();

// Hero ticker runs for everyone (its own pause button stops it).
// Seamless ticker marquee from the hero motto strip.
const ticker = $('.hero-editorial .hero-bottom');
const tickerContainer = ticker?.firstElementChild;
if (tickerContainer) {
  const group = document.createElement('div');
  group.className = 'ticker-group';
  while (tickerContainer.firstChild) group.append(tickerContainer.firstChild);
  const clone = group.cloneNode(true);
  clone.setAttribute('aria-hidden', 'true');
  tickerContainer.append(group, clone);
  ticker.classList.add('is-marquee');
  // Pause control: the strip runs for everyone; users can stop it.
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'ticker-toggle';
  toggle.setAttribute('aria-label', 'Остановить бегущую строку');
  toggle.textContent = '❚❚';
  toggle.addEventListener('click', () => {
    const paused = ticker.classList.toggle('is-paused');
    toggle.textContent = paused ? '▶' : '❚❚';
    toggle.setAttribute('aria-label', paused ? 'Запустить бегущую строку' : 'Остановить бегущую строку');
  });
  ticker.append(toggle);
}
if (!reduceMotion) {
  // Gentle pointer tilt on the hero phone.
  const heroArt = $('.editorial-art');
  const heroPhone = $('.editorial-phone');
  if (heroArt && heroPhone && matchMedia('(pointer: fine)').matches) {
    heroArt.addEventListener('pointermove', event => {
      const rect = heroPhone.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) / rect.width;
      const dy = (event.clientY - (rect.top + rect.height / 2)) / rect.height;
      heroPhone.style.setProperty('--tilt-x', `${(-dy * 4).toFixed(2)}deg`);
      heroPhone.style.setProperty('--tilt-y', `${(dx * 5).toFixed(2)}deg`);
    });
    heroArt.addEventListener('pointerleave', () => {
      heroPhone.style.setProperty('--tilt-x', '0deg');
      heroPhone.style.setProperty('--tilt-y', '0deg');
    });
  }
  // Staggered children for grid sections.
  $$('.how-grid, .about-benefits, .brand-wall').forEach(el => {
    el.classList.add('reveal-stagger');
    [...el.children].forEach((child, i) => { child.style.transitionDelay = `${Math.min(i, 7) * 70}ms`; });
    if ('IntersectionObserver' in window) {
      const obs = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); obs.unobserve(entry.target); } }), { threshold: 0.15 });
      obs.observe(el);
    } else el.classList.add('is-visible');
  });
}

renderGallery();
updateAccount();
syncFavorites();

loadSession();

// Support assistant: opened from the mascot hint. Requests go to /api/support/chat (DeepSeek). History lives in memory only.
(() => {
  const popover = document.getElementById('helper-popover');
  if (!popover || document.querySelector('.support-panel')) return;
  const history = [];

  const panel = document.createElement('section');
  panel.className = 'support-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', 'Помощник CAPSULE');
  panel.innerHTML = `
    <header class="support-head"><span>Помощник CAPSULE</span><button type="button" class="support-close" aria-label="Закрыть помощника">×</button></header>
    <div class="support-log" role="log" aria-live="polite"></div>
    <form class="support-form">
      <input type="text" class="support-input" maxlength="1000" placeholder="Напиши вопрос" aria-label="Вопрос" autocomplete="off">
      <button type="submit" class="support-send">Отправить</button>
    </form>`;

  const log = panel.querySelector('.support-log');
  const form = panel.querySelector('.support-form');
  const input = panel.querySelector('.support-input');
  const sendBtn = panel.querySelector('.support-send');

  const addMessage = (role, text) => {
    const el = document.createElement('div');
    el.className = `support-msg support-${role}`;
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  };

  const openPanel = () => {
    const helperToggle = document.getElementById('helper-toggle');
    popover.hidden = true;
    if (helperToggle) helperToggle.setAttribute('aria-expanded', 'false');
    panel.hidden = false;
    input.focus();
  };

  document.addEventListener('capsule:open-support', openPanel);

  panel.querySelector('.support-close').addEventListener('click', () => { panel.hidden = true; });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    history.push({ role: 'user', content: text });
    addMessage('user', text);
    sendBtn.disabled = true;
    try {
      const res = await fetch('/api/support/chat', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ messages: history.slice(-10) }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.answer) {
        history.push({ role: 'assistant', content: data.answer });
        addMessage('assistant', data.answer);
      } else {
        history.pop();
        addMessage('assistant', data.error || 'Не удалось отправить вопрос. Попробуйте позже.');
      }
    } catch {
      history.pop();
      addMessage('assistant', 'Нет связи с сервером. Попробуйте позже.');
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  });

  addMessage('assistant', 'Привет! Задай вопрос о CAPSULE: как работает подбор, сохранение вещей, аккаунт или данные.');
  document.body.append(panel);
})();
