// Демо-блоки: коллекция наград, колесо фортуны, примерка и цветотип. Без бэкенда, состояние в localStorage.
const KEY = 'capsule-rewards-v2';
// Progress is stored per user action. Levels and the wheel depend only on completed tasks.
const state = Object.assign({ photos: [], found: 0, invites: 0 }, JSON.parse(localStorage.getItem(KEY) || '{}'));
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const $ = (s, r = document) => r.querySelector(s);

const TASKS = [
  { id: 't1', title: 'Выложи 5 своих фото', xp: 300, total: 5, progress: () => state.photos.length, action: null },
  { id: 't2', title: 'Найди 10 товаров по фото', xp: 150, total: 10, progress: () => state.found, action: null },
  { id: 't3', title: 'Пригласи подругу', xp: 500, total: 1, progress: () => state.invites, action: 'invite' },
];
const LEVEL_NAMES = ['Новичок', 'Стилист', 'Коллекционер', 'Икона стиля'];
const taskDone = t => Math.min(t.progress(), t.total) >= t.total;
const completedCount = () => TASKS.filter(taskDone).length;
const wheelUnlocked = () => completedCount() === TASKS.length;
const INVITE_LINK = 'https://capsule.by/?ref=capsule';

const SEGMENTS = ['Скидка 5%', 'Мерч', 'Ещё вращение', 'Скидка 10%', 'Наклейки', 'Промокод −7%'];
const PRIZES = [
  { title: 'Вы выиграли скидку 5%', text: 'На мебель AMI. Код придёт в профиль.' },
  { title: 'Мерч CAPSULE', text: 'Носки, брелки, наклейки, календарики, зеркальце или ручки. Выберем на складе.' },
  { title: 'Ещё одно вращение', text: 'Колесо снова ждёт тебя.', again: true },
  { title: 'Скидка 10%', text: 'Дополнительная скидка на следующий заказ.' },
  { title: 'Наклейки в подарок', text: 'Набор наклеек CAPSULE с твоим следующим заказом.' },
  { title: 'Промокод −7%', text: 'Промокод на первый заказ через CAPSULE.' },
];
const SEG_COLORS = ['#6E2427', '#EBABAD', '#4F1A1C', '#FFD3D5', '#8E3A3D', '#D98C94'];

function rewardsHTML() {
  return `
  <div class="rewards rewards-profile" id="rewards" aria-labelledby="rewards-title">
    <div class="container rewards-grid">
      <div class="rewards-copy">
        <div class="section-index">ДОСТИЖЕНИЯ И БОНУСЫ</div>
        <h2 id="rewards-title">Твоя коллекция<br><em>наград</em></h2>
        <p>Собирай капсулы, ищи находки и зови подруг — открывай рамки, фоны профиля, стикеры и промокоды.</p>
        <div class="rewards-level"><strong id="rw-level"></strong><div class="xp-bar"><span id="rw-bar"></span></div><small id="rw-xp"></small></div>
        <div class="rewards-unlocks">
          <div><span>Рамка аватара</span><small>«Аура» — лавандовое свечение</small></div>
          <div><span>Фон профиля</span><small>«Розовый туман»</small></div>
          <div><span>Стикерпак</span><small>«Капсула настроения»</small></div>
          <div><span>Промокод −10%</span><small>на первый заказ через CAPSULE</small></div>
        </div>
      </div>
      <div class="rewards-side">
        <h3>Задания недели</h3>
        <div id="rw-tasks"></div>
        <p class="wheel-locked" id="wheel-locked">Колесо фортуны откроется, когда выполнишь все задания.</p>
        <div class="wheel-box" id="wheel-box">
          <h3>Колесо фортуны</h3>
          <div class="wheel-wrap"><svg id="wheel" viewBox="-100 -100 200 200" aria-label="Колесо фортуны"></svg><span class="wheel-pointer" aria-hidden="true"></span></div>
          <button class="button button-light" id="wheel-spin" type="button" disabled>Крутить колесо</button>
          <p id="wheel-result" class="wheel-result" aria-live="polite"></p>
          <small class="wheel-note">Демо: призы выпадают случайно. Реальные скидки появятся после подключения магазинов.</small>
        </div>
      </div>
    </div>
  </div>`;
}

const FIT_SHAPES = [['Песочные часы', 'hourglass'], ['Груша', 'triangle'], ['Яблоко', 'oval'], ['Прямая', 'rectangle'], ['Треугольник', 'inverted']];
const FIT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const FIT_HAIRS = [['Блонд', 'blonde', '#E0C27A'], ['Русый', 'brown', '#A8794A'], ['Каштан', 'chestnut', '#7A4A2A'], ['Чёрный', 'black', '#1E1A19'], ['Рыжий', 'red', '#B5532E']];
const FIT_SKINS = [
  { c: '#F6DCC8', name: 'светлый, тёплый' },
  { c: '#EED0BC', name: 'светлый, холодный' },
  { c: '#C98E66', name: 'средний, тёплый' },
  { c: '#8D5A3B', name: 'тёмный, тёплый' },
  { c: '#4A2C20', name: 'тёмный, холодный' },
];

// Fitting controls, shared by the virtual fitting section and the photo-search dialog.
// Identified by classes and data attributes only (no ids), so the same markup can appear twice.
function fitControlsHTML() {
  return `
  <div class="fit-controls">
        <div class="tryon-block"><span>Тип фигуры</span>
          <div class="shape-row fit-shape">${FIT_SHAPES.map(([label, key]) => `<button type="button" data-shape="${key}">${label}</button>`).join('')}</div>
        </div>
        <div class="tryon-sliders">
          <label>Рост <output data-out="h">172</output> см<input type="range" data-in="h" min="140" max="210" value="172"></label>
          <label>Грудь <output data-out="b">90</output> см<input type="range" data-in="b" min="60" max="140" value="90"></label>
          <label>Талия <output data-out="t">66</output> см<input type="range" data-in="t" min="50" max="130" value="66"></label>
          <label>Бёдра <output data-out="hp">94</output> см<input type="range" data-in="hp" min="70" max="150" value="94"></label>
        </div>
        <div class="tryon-block"><span>Размер</span>
          <div class="size-row fit-size">${FIT_SIZES.map(z => `<button type="button" data-size="${z}">${z}</button>`).join('')}</div>
        </div>
        <div class="tryon-block"><span>Цвет кожи</span>
          <div class="swatch-row fit-skin">${FIT_SKINS.map((k, i) => `<button type="button" class="swatch" data-skin="${i}" style="background:${k.c}" aria-label="${k.name}"></button>`).join('')}</div>
        </div>
        <div class="tryon-block"><span>Волосы</span>
          <div class="swatch-row fit-hair">${FIT_HAIRS.map(([label, key, c]) => `<button type="button" class="swatch" data-hair="${key}" style="background:${c}" aria-label="${label}"></button>`).join('')}</div>
        </div>
        <p class="colortype fit-colortype"></p>
        <p class="fit-ai-status" role="status" aria-live="polite"></p>
  </div>`;
}

// Model preview and render button, shown only inside the photo-search dialog.
function fitPreviewHTML() {
  return `
  <div class="tryon-figure fit-preview">
    <div class="tryon-card">
      <img src="/assets/fit-model.webp" alt="Модель в примерке" id="tryon-img" width="900" height="491">
      <div class="tryon-params"><strong>Параметры модели</strong><small class="fit-caption"></small></div>
    </div>
  </div>
  <button type="button" class="button button-wine tryon-render" id="tryon-render">Сгенерировать на моей фигуре</button>
  <p class="tryon-note" id="tryon-note"></p>`;
}

function tryonHTML() {
  return `
  <section class="tryon section" id="tryon" aria-labelledby="tryon-title">
    <div class="container tryon-grid">
      <div class="tryon-panel">
        <div class="section-index">ВИРТУАЛЬНАЯ ПРИМЕРКА</div>
        <h2 id="tryon-title">Посмотри, как вещь<br><em>сидит именно на тебе</em></h2>
        <p>Выбери тип фигуры и параметры — модель повторит твою фигуру. Ниже можно определить цветотип.</p>
        ${fitControlsHTML()}
        <button type="button" class="button tryon-render" id="tryon-render">Сгенерировать на моей фигуре</button>
        <p class="tryon-note" id="tryon-note"></p>
      </div>
      <div class="tryon-figure">
        <div class="tryon-card">
          <img src="/assets/fit-model.webp" alt="Модель в примерке" id="tryon-img" width="900" height="491">
          <div class="tryon-params"><strong>Параметры модели</strong><small class="fit-caption"></small></div>
        </div>
      </div>
    </div>
  </section>`;
}

function renderRewards(root = document) {
  const $ = sel => root.querySelector(sel);
  const done = completedCount();
  const level = 1 + done;
  const xp = TASKS.filter(taskDone).reduce((sum, t) => sum + t.xp, 0);
  const xpTotal = TASKS.reduce((sum, t) => sum + t.xp, 0);
  $('#rw-level').textContent = `Уровень ${level} из ${TASKS.length + 1} · ${LEVEL_NAMES[done]}`;
  $('#rw-bar').style.width = (done / TASKS.length * 100) + '%';
  $('#rw-xp').textContent = `${xp} / ${xpTotal} баллов`;
  $('#rw-tasks').innerHTML = TASKS.map(t => {
    const cur = Math.min(t.progress(), t.total);
    const ok = cur >= t.total;
    const action = t.action === 'invite' && !ok
      ? '<button type="button" class="button button-light" data-invite="1">Пригласить подругу</button>' : '';
    const status = ok ? '<span class="task-done">Выполнено</span>' : '';
    return `<div class="task"><div><strong>${t.title}</strong><span>+${t.xp} баллов</span></div><div class="xp-bar"><span style="width:${cur / t.total * 100}%"></span></div><small>${cur}/${t.total}</small>${status}${action}</div>`;
  }).join('');
  const unlocked = wheelUnlocked();
  const box = $('#wheel-box'), note = $('#wheel-locked');
  if (box) box.hidden = !unlocked;
  if (note) note.hidden = unlocked;
  const spin = $('#wheel-spin');
  if (spin) spin.disabled = !unlocked;
}

function drawWheel(angle = 0, root = document) {
  const n = SEGMENTS.length, step = 360 / n;
  const pt = (r, a) => [r * Math.cos((a - 90) * Math.PI / 180), r * Math.sin((a - 90) * Math.PI / 180)];
  const parts = SEGMENTS.map((label, i) => {
    const a0 = i * step, a1 = (i + 1) * step;
    const [x0, y0] = pt(96, a0), [x1, y1] = pt(96, a1);
    const mid = (a0 + a1) / 2, [tx, ty] = pt(60, mid);
    return `<path d="M0 0 L${x0} ${y0} A96 96 0 0 1 ${x1} ${y1} Z" fill="${SEG_COLORS[i]}" stroke="#faf8f1" stroke-width="1.5"/>` +
      `<text x="${tx}" y="${ty}" transform="rotate(${mid} ${tx} ${ty})" text-anchor="middle" font-size="7.5" fill="${i === 0 || i === 2 || i === 4 ? '#fff' : '#4F1A1C'}" font-family="Manrope,sans-serif">${label}</text>`;
  }).join('');
  root.querySelector('#wheel').innerHTML = `<g id="wheel-g" style="transform:rotate(${angle}deg);transition:transform 3.2s cubic-bezier(.17,.67,.2,1)">${parts}<circle r="10" fill="#faf8f1"/></g>`;
}

let wheelAngle = 0;
function spin() {
  if (!wheelUnlocked()) return;
  const btn = $('#wheel-spin'); btn.disabled = true;
  const idx = Math.floor(Math.random() * SEGMENTS.length);
  const step = 360 / SEGMENTS.length;
  wheelAngle += 360 * 5 + (360 - (idx * step + step / 2));
  drawWheel(wheelAngle);
  setTimeout(() => {
    const r = PRIZES[idx];
    $('#wheel-result').innerHTML = `<strong>${r.title}</strong><span>${r.text}</span>` +
      (r.again ? `<button type="button" class="wheel-again" id="wheel-again">Крутить ещё раз</button>` : '');
    btn.disabled = false;
    const again = $('#wheel-again');
    if (again) again.addEventListener('click', () => { $('#wheel-result').textContent = ''; spin(); });
  }, 3300);
}

const SKIN_TYPES = ['Весна', 'Лето', 'Осень', 'Осень', 'Зима'];
const HAIR_LABEL = { blonde: 'блонд', brown: 'русый', chestnut: 'каштан', black: 'чёрный', red: 'рыжий' };
const SHAPE_LABEL = { hourglass: 'Песочные часы', triangle: 'Груша', oval: 'Яблоко', rectangle: 'Прямая', inverted: 'Треугольник' };
const fit = { height: 172, bust: 90, waist: 66, hips: 94, bodyType: 'hourglass', size: 'M', skin: 0, hair: 'chestnut' };
let fitLoggedIn = false;
let fitSaveTimer = null;

const $$ = (s, r = document) => [...r.querySelectorAll(s)];

function renderTryon() {
  const h = fit.height, b = fit.bust, t = fit.waist, hp = fit.hips;
  $$('[data-out="h"]').forEach(el => { el.textContent = h; });
  $$('[data-out="b"]').forEach(el => { el.textContent = b; });
  $$('[data-out="t"]').forEach(el => { el.textContent = t; });
  $$('[data-out="hp"]').forEach(el => { el.textContent = hp; });
  const caption = `${h} см · ${b}/${t}/${hp} · ${fit.size} · ${SHAPE_LABEL[fit.bodyType]} · волосы: ${HAIR_LABEL[fit.hair]}`;
  $$('.fit-caption').forEach(el => { el.textContent = caption; });
  // Preview only: the model image is scaled from hips/bust relative to the base figure (94/90 cm).
  const width = Math.max(0.9, Math.min(1.1, 1 + (hp - 94) / 400 + (b - 90) / 500));
  const img = document.getElementById('tryon-img');
  if (img) { img.style.transform = `scaleX(${width.toFixed(3)})`; img.style.transition = 'transform .35s ease'; }
  const colortype = `Цветотип (демо): ${SKIN_TYPES[fit.skin]}. Подбор цветов в палитре ${SKIN_TYPES[fit.skin].toLowerCase()}.`;
  $$('.fit-colortype').forEach(el => { el.textContent = colortype; });
}

function syncSelectors() {
  $$('.fit-shape [data-shape]').forEach(el => el.classList.toggle('active', el.dataset.shape === fit.bodyType));
  $$('.fit-size [data-size]').forEach(el => el.classList.toggle('active', el.dataset.size === fit.size));
  $$('.fit-skin [data-skin]').forEach(el => el.classList.toggle('active', +el.dataset.skin === fit.skin));
  $$('.fit-hair [data-hair]').forEach(el => el.classList.toggle('active', el.dataset.hair === fit.hair));
  $$('[data-in]').forEach(el => { el.value = fit[IN_MAP[el.dataset.in]]; });
}

function scheduleFitSave() {
  if (!fitLoggedIn) return;
  clearTimeout(fitSaveTimer);
  fitSaveTimer = setTimeout(() => {
    fetch('/api/fit/profile', {
      method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ height: fit.height, bust: fit.bust, waist: fit.waist, hips: fit.hips, bodyType: fit.bodyType, size: fit.size, skin: ['light', 'fair', 'tan', 'brown', 'dark'][fit.skin], hair: fit.hair, colorType: ['spring', 'summer', 'autumn', 'autumn', 'winter'][fit.skin] }),
    }).catch(() => {});
  }, 600);
}

async function loadFitProfile() {
  try {
    const r = await fetch('/api/fit/profile', { credentials: 'same-origin' });
    if (!r.ok) return;
    fitLoggedIn = true;
    const { profile } = await r.json();
    if (!profile) return;
    if (profile.height) markHeightSet();
    Object.assign(fit, { height: profile.height, bust: profile.bust, waist: profile.waist, hips: profile.hips, bodyType: profile.bodyType, size: profile.size, hair: profile.hair });
    const skinIdx = ['light', 'fair', 'tan', 'brown', 'dark'].indexOf(profile.skin);
    if (skinIdx !== -1) fit.skin = skinIdx;
    syncSelectors(); renderTryon();
  } catch (_) { /* not logged in or API unavailable: keep local preview */ }
}

async function renderFit() {
  const note = $('#tryon-note');
  note.textContent = 'Готовлю примерку…';
  if (!fitLoggedIn) { note.textContent = 'Войди в аккаунт, чтобы сохранить параметры и сгенерировать примерку.'; return; }
  scheduleFitSave();
  try {
    const r = await fetch('/api/fit/render', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { note.textContent = d.error || 'Не получилось построить примерку. Попробуй позже.'; return; }
    note.textContent = d.mode === 'demo' ? 'Показан предпросмотр по твоим параметрам. Полная генерация по фото появится позже.' : 'Примерка готова.';
    if (d.image) $('#tryon-img').src = d.image;
  } catch (_) { note.textContent = 'Нет связи с сервером. Попробуй позже.'; }
}

const IN_MAP = { h: 'height', b: 'bust', t: 'waist', hp: 'hips' };

function onFitClick(e) {
  const shape = e.target.closest('[data-shape]');
  if (shape) { fit.bodyType = shape.dataset.shape; syncSelectors(); renderTryon(); return scheduleFitSave(); }
  const size = e.target.closest('[data-size]');
  if (size) { fit.size = size.dataset.size; syncSelectors(); renderTryon(); return scheduleFitSave(); }
  const hair = e.target.closest('[data-hair]');
  if (hair) { fit.hair = hair.dataset.hair; syncSelectors(); renderTryon(); return scheduleFitSave(); }
  const skin = e.target.closest('[data-skin]');
  if (skin) { fit.skin = +skin.dataset.skin; syncSelectors(); renderTryon(); return scheduleFitSave(); }
}

function onFitInput(e) {
  const key = IN_MAP[e.target.dataset.in];
  if (key) {
    fit[key] = +e.target.value; renderTryon(); scheduleFitSave();
    if (key === 'height') markHeightSet();
  }
}

// The AI estimate needs the user's real height. Remember when the user has entered it.
const HEIGHT_FLAG = 'capsule-fit-height-set';
function markHeightSet() { try { localStorage.setItem(HEIGHT_FLAG, '1'); } catch (_) {} }
function heightIsSet() { try { return localStorage.getItem(HEIGHT_FLAG) === '1'; } catch (_) { return false; } }

function setFitStatus(text, tone = '') {
  $$('.fit-ai-status').forEach(el => { el.textContent = text; el.dataset.tone = tone; });
}

// Runs the on-device body analysis for a photo the user uploaded (not for sample products).
let fitAiRunId = 0;
async function runFitAnalysis(url) {
  const runId = ++fitAiRunId;
  if (!heightIsSet()) {
    setFitStatus('Укажи свой рост выше: от него ИИ считает объёмы по фото.', 'warn');
    const input = document.getElementById('in-h');
    if (input) input.focus();
    return;
  }
  try {
    const { analyzePhoto } = await import('./body-ai.js');
    const result = await analyzePhoto(url, fit.height, msg => { if (runId === fitAiRunId) setFitStatus(msg); });
    if (runId !== fitAiRunId) return;
    if (!result.ok) { setFitStatus(result.reason, 'warn'); return; }
    Object.assign(fit, { bust: result.bust, waist: result.waist, hips: result.hips, bodyType: result.bodyType });
    syncSelectors(); renderTryon(); scheduleFitSave();
    const shape = SHAPE_LABEL[result.bodyType];
    const note = (result.warnings || []).join(' ');
    setFitStatus(`ИИ оценил фигуру: ${shape}, ${result.bust}/${result.waist}/${result.hips} см. Это оценка по фото, проверь и поправь вручную.${note ? ' ' + note : ''}`, 'ok');
  } catch (err) {
    if (runId === fitAiRunId) setFitStatus('Не удалось запустить распознавание. Проверь интернет и попробуй ещё раз.', 'warn');
  }
}
document.addEventListener('capsule:photo', e => { if (!e.detail.sample) runFitAnalysis(e.detail.url); });
document.addEventListener('capsule:photo-saved', e => {
  if (e.detail.id && !state.photos.includes(e.detail.id)) { state.photos.push(e.detail.id); save(); }
});
document.addEventListener('capsule:search', e => { state.found += Math.max(0, +e.detail.count || 0); save(); });;


// Rewards live only in the user's profile (account dialog), not on the main page.
function mountRewards(el) {
  el.innerHTML = rewardsHTML();
  renderRewards(el); drawWheel(0, el);
  el.onclick = e => {
    if (e.target.closest('[data-invite]')) {
      navigator.clipboard?.writeText(INVITE_LINK).catch(() => {});
      state.invites += 1; save(); renderRewards(el);
      return;
    }
    if (e.target.closest('#wheel-spin')) return spin();
  };
}
window.capsuleRewards = { mount: mountRewards };

function init() {
  const host = document.getElementById('features-root');
  if (!host) return;
  host.innerHTML = '';
  const uploadFit = document.getElementById('upload-fit');
  if (uploadFit) uploadFit.innerHTML = '<p class="upload-fit-intro">Расскажи о себе — и мы подберём вещи под твою фигуру и цвет.</p>' + fitControlsHTML() + fitPreviewHTML();
  syncSelectors(); renderTryon();
  const checkSession = () => fetch('/api/me', { credentials: 'same-origin' })
    .then(r => (r.ok ? r.json() : null))
    .then(d => { const sec = document.getElementById('rewards'); fitLoggedIn = !!(d && d.user); if (fitLoggedIn) loadFitProfile(); })
    .catch(() => { const sec = document.getElementById('rewards'); fitLoggedIn = false; });
  checkSession();
  window.addEventListener('capsule:session', checkSession);
  host.addEventListener('click', e => {
    if (e.target.closest('#tryon-render')) return renderFit();
    onFitClick(e);
  });
  host.addEventListener('input', onFitInput);
  // The photo-search dialog carries the same fitting controls.
  const dialog = document.getElementById('upload-dialog');
  if (dialog) {
    dialog.addEventListener('click', e => { if (e.target.closest('#tryon-render')) return renderFit(); onFitClick(e); });
    dialog.addEventListener('input', onFitInput);
  }
}

init();
