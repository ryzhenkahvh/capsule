(function polyfill() {
  const relList = document.createElement("link").relList;
  if (relList && relList.supports && relList.supports("modulepreload")) {
    return;
  }
  for (const link of document.querySelectorAll('link[rel="modulepreload"]')) {
    processPreload(link);
  }
  new MutationObserver((mutations) => {
    for (const mutation of mutations) {
      if (mutation.type !== "childList") {
        continue;
      }
      for (const node of mutation.addedNodes) {
        if (node.tagName === "LINK" && node.rel === "modulepreload")
          processPreload(node);
      }
    }
  }).observe(document, { childList: true, subtree: true });
  function getFetchOpts(link) {
    const fetchOpts = {};
    if (link.integrity) fetchOpts.integrity = link.integrity;
    if (link.referrerPolicy) fetchOpts.referrerPolicy = link.referrerPolicy;
    if (link.crossOrigin === "use-credentials")
      fetchOpts.credentials = "include";
    else if (link.crossOrigin === "anonymous") fetchOpts.credentials = "omit";
    else fetchOpts.credentials = "same-origin";
    return fetchOpts;
  }
  function processPreload(link) {
    if (link.ep)
      return;
    link.ep = true;
    const fetchOpts = getFetchOpts(link);
    fetch(link.href, fetchOpts);
  }
})();
const scriptRel = "modulepreload";
const assetsURL = function(dep) {
  return "/" + dep;
};
const seen = {};
const __vitePreload = function preload(baseModule, deps, importerUrl) {
  let promise = Promise.resolve();
  if (deps && deps.length > 0) {
    let allSettled2 = function(promises) {
      return Promise.all(
        promises.map(
          (p) => Promise.resolve(p).then(
            (value) => ({ status: "fulfilled", value }),
            (reason) => ({ status: "rejected", reason })
          )
        )
      );
    };
    document.getElementsByTagName("link");
    const cspNonceMeta = document.querySelector(
      "meta[property=csp-nonce]"
    );
    const cspNonce = cspNonceMeta?.nonce || cspNonceMeta?.getAttribute("nonce");
    promise = allSettled2(
      deps.map((dep) => {
        dep = assetsURL(dep);
        if (dep in seen) return;
        seen[dep] = true;
        const isCss = dep.endsWith(".css");
        const cssSelector = isCss ? '[rel="stylesheet"]' : "";
        if (document.querySelector(`link[href="${dep}"]${cssSelector}`)) {
          return;
        }
        const link = document.createElement("link");
        link.rel = isCss ? "stylesheet" : scriptRel;
        if (!isCss) {
          link.as = "script";
        }
        link.crossOrigin = "";
        link.href = dep;
        if (cspNonce) {
          link.setAttribute("nonce", cspNonce);
        }
        document.head.appendChild(link);
        if (isCss) {
          return new Promise((res, rej) => {
            link.addEventListener("load", res);
            link.addEventListener(
              "error",
              () => rej(new Error(`Unable to preload CSS for ${dep}`))
            );
          });
        }
      })
    );
  }
  function handlePreloadError(err) {
    const e = new Event("vite:preloadError", {
      cancelable: true
    });
    e.payload = err;
    window.dispatchEvent(e);
    if (!e.defaultPrevented) {
      throw err;
    }
  }
  return promise.then((res) => {
    for (const item of res || []) {
      if (item.status !== "rejected") continue;
      handlePreloadError(item.reason);
    }
    return baseModule().catch(handlePreloadError);
  });
};
const __vite_glob_0_0 = "/assets/about-editorial-C4ku4RpZ.webp";
const __vite_glob_0_1 = "data:image/webp;base64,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";
const __vite_glob_0_2 = "/assets/blouse-CNU9UAnF.webp";
const __vite_glob_0_3 = "/assets/capsule-look-CtTmLweP.webp";
const __vite_glob_0_4 = "/assets/couple-DRVjIizU.webp";
const __vite_glob_0_5 = "/assets/dress-CaauA3ox.webp";
const __vite_glob_0_6 = "data:image/webp;base64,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";
const __vite_glob_0_7 = "/assets/jewelry-Dt465b5t.webp";
const __vite_glob_0_8 = "/assets/leopard-dark-B0eKrs0O.webp";
const __vite_glob_0_9 = "/assets/leopard-pink-tB8RUZVV.webp";
const __vite_glob_0_10 = "/assets/logo-512-CNN3Lnum.webp";
const __vite_glob_0_11 = "/assets/logo-light-k0E90E2y.webp";
const __vite_glob_0_12 = "/assets/lounge-BnUgLQN5.webp";
const __vite_glob_0_13 = "/assets/mascot-bag-Ce4A1rH8.webp";
const __vite_glob_0_14 = "/assets/mascot-cool-BPjpUjQf.webp";
const __vite_glob_0_15 = "/assets/mascot-form-LQNHHJVY.webp";
const __vite_glob_0_16 = "/assets/mascot-heart-B0gBJ6c7.webp";
const __vite_glob_0_17 = "/assets/mascot-hello-CCb0uwgF.webp";
const __vite_glob_0_18 = "/assets/mascot-hero-DpF3QN-j.webp";
const __vite_glob_0_19 = "/assets/mascot-idea-BejKuCqG.webp";
const __vite_glob_0_20 = "/assets/mascot-vest-Doz4buZM.webp";
const __vite_glob_0_21 = "/assets/mens-look-B7lxgfwB.webp";
const __vite_glob_0_22 = "/assets/mood-01-CLkR6WJ2.webp";
const __vite_glob_0_23 = "/assets/mood-02-CxI0Pbt8.webp";
const __vite_glob_0_24 = "/assets/mood-03-BJMa4Eqw.webp";
const __vite_glob_0_25 = "/assets/mood-04-J2dZQDfS.webp";
const __vite_glob_0_26 = "/assets/mood-05-DflDTfeF.webp";
const __vite_glob_0_27 = "/assets/mood-06-Ef3peyer.webp";
const __vite_glob_0_28 = "/assets/mood-07-BQ2-g5x5.webp";
const __vite_glob_0_29 = "/assets/mood-08-6rDc_5sI.webp";
const __vite_glob_0_30 = "/assets/mood-09-CksQGIXf.webp";
const __vite_glob_0_31 = "/assets/mood-10-vtbw9ICg.webp";
const __vite_glob_0_32 = "/assets/mood-11-DL4Ad_AC.webp";
const __vite_glob_0_33 = "/assets/mood-12-Bm4L8B2c.webp";
const __vite_glob_0_34 = "/assets/mood-13-DZO22LnI.webp";
const __vite_glob_0_35 = "/assets/mood-14-Fj2Mk6Mm.webp";
const __vite_glob_0_36 = "/assets/mood-15-DfUxRj1E.webp";
const __vite_glob_0_37 = "/assets/mood-16-OwnOn0hD.webp";
const __vite_glob_0_38 = "/assets/mood-17-CayvQlMP.webp";
const __vite_glob_0_39 = "/assets/mood-18-Big1DCcb.webp";
const __vite_glob_0_40 = "/assets/mood-19-DKX6_Yf8.webp";
const __vite_glob_0_41 = "/assets/mood-20-CHUnlIb8.webp";
const __vite_glob_0_42 = "/assets/nails-DxY3YeEm.webp";
const __vite_glob_0_43 = "/assets/newsprint-cutout-DIPMMD4p.webp";
const __vite_glob_0_44 = "/assets/newsprint-0UpLjIs8.webp";
const __vite_glob_0_45 = "/assets/photo-similar-BFyTtpjE.webp";
const __vite_glob_0_46 = "/assets/social-dariicci-DDhGN9G7.webp";
const __vite_glob_0_47 = "/assets/social-evamarkevich-B95kxnrV.webp";
const __vite_glob_0_48 = "/assets/social-katyushkins-CWlhnL48.webp";
const __vite_glob_0_49 = "/assets/social-maymont-BP0RkqaV.webp";
const __vite_glob_0_50 = "/assets/social-mazhorka-CzZr2fkm.webp";
const __vite_glob_0_51 = "/assets/social-missah-BBv4p99J.webp";
const __vite_glob_0_52 = "/assets/social-modnica-BB34pDzt.webp";
const __vite_glob_0_53 = "/assets/social-solominsk-CyB_9TFT.webp";
const __vite_glob_0_54 = "/assets/sweater-CoxZMobF.webp";
const __vite_glob_0_55 = "/assets/trousers-CBrDYibc.webp";
const COLOR_LABELS = {
  black: "чёрный",
  white: "белый",
  gray: "серый",
  brown: "коричневый",
  beige: "бежевый",
  blue: "синий",
  green: "зелёный",
  red: "красный",
  pink: "розовый",
  purple: "фиолетовый",
  yellow: "жёлтый",
  orange: "оранжевый"
};
const KEY = "capsule-rewards-v2";
const state = Object.assign({ photos: [], found: 0, invites: 0 }, JSON.parse(localStorage.getItem(KEY) || "{}"));
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const $$1 = (s, r = document) => r.querySelector(s);
const TASKS = [
  { id: "t1", title: "Выложи 5 своих фото", xp: 300, total: 5, progress: () => state.photos.length, action: null },
  { id: "t2", title: "Найди 10 товаров по фото", xp: 150, total: 10, progress: () => state.found, action: null },
  { id: "t3", title: "Пригласи подругу", xp: 500, total: 1, progress: () => state.invites, action: "invite" }
];
const LEVEL_NAMES = ["Новичок", "Стилист", "Коллекционер", "Икона стиля"];
const taskDone = (t) => Math.min(t.progress(), t.total) >= t.total;
const completedCount = () => TASKS.filter(taskDone).length;
const wheelUnlocked = () => completedCount() === TASKS.length;
const INVITE_LINK = "https://capsule.by/?ref=capsule";
const SEGMENTS = ["Скидка 5%", "Мерч", "Ещё вращение", "Скидка 10%", "Наклейки", "Промокод −7%"];
const PRIZES = [
  { title: "Вы выиграли скидку 5%", text: "На мебель AMI. Код придёт в профиль." },
  { title: "Мерч CAPSULE", text: "Носки, брелки, наклейки, календарики, зеркальце или ручки. Выберем на складе." },
  { title: "Ещё одно вращение", text: "Колесо снова ждёт тебя.", again: true },
  { title: "Скидка 10%", text: "Дополнительная скидка на следующий заказ." },
  { title: "Наклейки в подарок", text: "Набор наклеек CAPSULE с твоим следующим заказом." },
  { title: "Промокод −7%", text: "Промокод на первый заказ через CAPSULE." }
];
const SEG_COLORS = ["#6E2427", "#EBABAD", "#4F1A1C", "#FFD3D5", "#8E3A3D", "#D98C94"];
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
const FIT_SHAPES = [["Песочные часы", "hourglass"], ["Груша", "triangle"], ["Яблоко", "oval"], ["Прямая", "rectangle"], ["Треугольник", "inverted"]];
const FIT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const FIT_HAIRS = [["Блонд", "blonde", "#E0C27A"], ["Русый", "brown", "#A8794A"], ["Каштан", "chestnut", "#7A4A2A"], ["Чёрный", "black", "#1E1A19"], ["Рыжий", "red", "#B5532E"]];
const FIT_SKINS = [
  { c: "#F6DCC8", name: "светлый, тёплый" },
  { c: "#EED0BC", name: "светлый, холодный" },
  { c: "#C98E66", name: "средний, тёплый" },
  { c: "#8D5A3B", name: "тёмный, тёплый" },
  { c: "#4A2C20", name: "тёмный, холодный" }
];
function fitControlsHTML() {
  return `
  <div class="fit-controls">
        <div class="tryon-block"><span>Тип фигуры</span>
          <div class="shape-row fit-shape">${FIT_SHAPES.map(([label, key]) => `<button type="button" data-shape="${key}">${label}</button>`).join("")}</div>
        </div>
        <div class="tryon-sliders">
          <label>Рост <output data-out="h">172</output> см<input type="range" data-in="h" min="140" max="210" value="172"></label>
          <label>Грудь <output data-out="b">90</output> см<input type="range" data-in="b" min="60" max="140" value="90"></label>
          <label>Талия <output data-out="t">66</output> см<input type="range" data-in="t" min="50" max="130" value="66"></label>
          <label>Бёдра <output data-out="hp">94</output> см<input type="range" data-in="hp" min="70" max="150" value="94"></label>
        </div>
        <div class="tryon-block"><span>Размер</span>
          <div class="size-row fit-size">${FIT_SIZES.map((z) => `<button type="button" data-size="${z}">${z}</button>`).join("")}</div>
        </div>
        <div class="tryon-block"><span>Цвет кожи</span>
          <div class="swatch-row fit-skin">${FIT_SKINS.map((k, i) => `<button type="button" class="swatch" data-skin="${i}" style="background:${k.c}" aria-label="${k.name}"></button>`).join("")}</div>
        </div>
        <div class="tryon-block"><span>Волосы</span>
          <div class="swatch-row fit-hair">${FIT_HAIRS.map(([label, key, c]) => `<button type="button" class="swatch" data-hair="${key}" style="background:${c}" aria-label="${label}"></button>`).join("")}</div>
        </div>
        <p class="colortype fit-colortype"></p>
        <p class="fit-ai-status" role="status" aria-live="polite"></p>
  </div>`;
}
function fitPreviewHTML() {
  return `<p class="tryon-note">Параметры можно сохранить в аккаунте. Автоматический подбор по фигуре и виртуальная примерка пока не подключены.</p>
  <button type="button" class="button button-wine tryon-render" id="tryon-render">Сохранить параметры</button>
  <p class="tryon-note" id="tryon-note" role="status"></p>`;
}
function renderRewards(root = document) {
  const $2 = (sel) => root.querySelector(sel);
  const done = completedCount();
  const level = 1 + done;
  const xp = TASKS.filter(taskDone).reduce((sum, t) => sum + t.xp, 0);
  const xpTotal = TASKS.reduce((sum, t) => sum + t.xp, 0);
  $2("#rw-level").textContent = `Уровень ${level} из ${TASKS.length + 1} · ${LEVEL_NAMES[done]}`;
  $2("#rw-bar").style.width = done / TASKS.length * 100 + "%";
  $2("#rw-xp").textContent = `${xp} / ${xpTotal} баллов`;
  $2("#rw-tasks").innerHTML = TASKS.map((t) => {
    const cur = Math.min(t.progress(), t.total);
    const ok = cur >= t.total;
    const action = t.action === "invite" && !ok ? '<button type="button" class="button button-light" data-invite="1">Пригласить подругу</button>' : "";
    const status = ok ? '<span class="task-done">Выполнено</span>' : "";
    return `<div class="task"><div><strong>${t.title}</strong><span>+${t.xp} баллов</span></div><div class="xp-bar"><span style="width:${cur / t.total * 100}%"></span></div><small>${cur}/${t.total}</small>${status}${action}</div>`;
  }).join("");
  const unlocked = wheelUnlocked();
  const box = $2("#wheel-box"), note = $2("#wheel-locked");
  if (box) box.hidden = !unlocked;
  if (note) note.hidden = unlocked;
  const spin2 = $2("#wheel-spin");
  if (spin2) spin2.disabled = !unlocked;
}
function drawWheel(angle = 0, root = document) {
  const n = SEGMENTS.length, step = 360 / n;
  const pt = (r, a) => [r * Math.cos((a - 90) * Math.PI / 180), r * Math.sin((a - 90) * Math.PI / 180)];
  const parts = SEGMENTS.map((label, i) => {
    const a0 = i * step, a1 = (i + 1) * step;
    const [x0, y0] = pt(96, a0), [x1, y1] = pt(96, a1);
    const mid = (a0 + a1) / 2, [tx, ty] = pt(60, mid);
    return `<path d="M0 0 L${x0} ${y0} A96 96 0 0 1 ${x1} ${y1} Z" fill="${SEG_COLORS[i]}" stroke="#faf8f1" stroke-width="1.5"/><text x="${tx}" y="${ty}" transform="rotate(${mid} ${tx} ${ty})" text-anchor="middle" font-size="7.5" fill="${i === 0 || i === 2 || i === 4 ? "#fff" : "#4F1A1C"}" font-family="Manrope,sans-serif">${label}</text>`;
  }).join("");
  root.querySelector("#wheel").innerHTML = `<g id="wheel-g" style="transform:rotate(${angle}deg);transition:transform 3.2s cubic-bezier(.17,.67,.2,1)">${parts}<circle r="10" fill="#faf8f1"/></g>`;
}
let wheelAngle = 0;
function spin() {
  if (!wheelUnlocked()) return;
  const btn = $$1("#wheel-spin");
  btn.disabled = true;
  const idx = Math.floor(Math.random() * SEGMENTS.length);
  const step = 360 / SEGMENTS.length;
  wheelAngle += 360 * 5 + (360 - (idx * step + step / 2));
  drawWheel(wheelAngle);
  setTimeout(() => {
    const r = PRIZES[idx];
    $$1("#wheel-result").innerHTML = `<strong>${r.title}</strong><span>${r.text}</span>` + (r.again ? `<button type="button" class="wheel-again" id="wheel-again">Крутить ещё раз</button>` : "");
    btn.disabled = false;
    const again = $$1("#wheel-again");
    if (again) again.addEventListener("click", () => {
      $$1("#wheel-result").textContent = "";
      spin();
    });
  }, 3300);
}
const SKIN_TYPES = ["Весна", "Лето", "Осень", "Осень", "Зима"];
const HAIR_LABEL = { blonde: "блонд", brown: "русый", chestnut: "каштан", black: "чёрный", red: "рыжий" };
const SHAPE_LABEL = { hourglass: "Песочные часы", triangle: "Груша", oval: "Яблоко", rectangle: "Прямая", inverted: "Треугольник" };
const fit = { height: 172, bust: 90, waist: 66, hips: 94, bodyType: "hourglass", size: "M", skin: 0, hair: "chestnut" };
let fitLoggedIn = false;
let fitSaveTimer = null;
const $$$1 = (s, r = document) => [...r.querySelectorAll(s)];
function renderTryon() {
  const h = fit.height, b = fit.bust, t = fit.waist, hp = fit.hips;
  $$$1('[data-out="h"]').forEach((el) => {
    el.textContent = h;
  });
  $$$1('[data-out="b"]').forEach((el) => {
    el.textContent = b;
  });
  $$$1('[data-out="t"]').forEach((el) => {
    el.textContent = t;
  });
  $$$1('[data-out="hp"]').forEach((el) => {
    el.textContent = hp;
  });
  const caption = `${h} см · ${b}/${t}/${hp} · ${fit.size} · ${SHAPE_LABEL[fit.bodyType]} · волосы: ${HAIR_LABEL[fit.hair]}`;
  $$$1(".fit-caption").forEach((el) => {
    el.textContent = caption;
  });
  const width = Math.max(0.9, Math.min(1.1, 1 + (hp - 94) / 400 + (b - 90) / 500));
  const img = document.getElementById("tryon-img");
  if (img) {
    img.style.transform = `scaleX(${width.toFixed(3)})`;
    img.style.transition = "transform .35s ease";
  }
  const colortype = `Цветотип (демо): ${SKIN_TYPES[fit.skin]}. Подбор цветов в палитре ${SKIN_TYPES[fit.skin].toLowerCase()}.`;
  $$$1(".fit-colortype").forEach((el) => {
    el.textContent = colortype;
  });
}
function syncSelectors() {
  $$$1(".fit-shape [data-shape]").forEach((el) => el.classList.toggle("active", el.dataset.shape === fit.bodyType));
  $$$1(".fit-size [data-size]").forEach((el) => el.classList.toggle("active", el.dataset.size === fit.size));
  $$$1(".fit-skin [data-skin]").forEach((el) => el.classList.toggle("active", +el.dataset.skin === fit.skin));
  $$$1(".fit-hair [data-hair]").forEach((el) => el.classList.toggle("active", el.dataset.hair === fit.hair));
  $$$1("[data-in]").forEach((el) => {
    el.value = fit[IN_MAP[el.dataset.in]];
  });
}
function scheduleFitSave() {
  if (!fitLoggedIn) return;
  clearTimeout(fitSaveTimer);
  fitSaveTimer = setTimeout(() => {
    saveFitProfile().catch((error) => setFitStatus(error.message || "Не удалось сохранить параметры.", "warn"));
  }, 600);
}
async function saveFitProfile() {
  const response = await fetch("/api/fit/profile", {
    method: "PUT",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ height: fit.height, bust: fit.bust, waist: fit.waist, hips: fit.hips, bodyType: fit.bodyType, size: fit.size, skin: ["light", "fair", "tan", "brown", "dark"][fit.skin], hair: fit.hair, colorType: ["spring", "summer", "autumn", "autumn", "winter"][fit.skin] })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Не удалось сохранить параметры.");
  return data;
}
async function loadFitProfile() {
  try {
    const r = await fetch("/api/fit/profile", { credentials: "same-origin" });
    if (!r.ok) return;
    fitLoggedIn = true;
    const { profile } = await r.json();
    if (!profile) return;
    if (profile.height) markHeightSet();
    Object.assign(fit, { height: profile.height, bust: profile.bust, waist: profile.waist, hips: profile.hips, bodyType: profile.bodyType, size: profile.size, hair: profile.hair });
    const skinIdx = ["light", "fair", "tan", "brown", "dark"].indexOf(profile.skin);
    if (skinIdx !== -1) fit.skin = skinIdx;
    syncSelectors();
    renderTryon();
  } catch (_) {
  }
}
async function renderFit() {
  const note = $$1("#tryon-note");
  if (!note) return;
  if (!fitLoggedIn) {
    note.textContent = "Войди в аккаунт, чтобы сохранить параметры.";
    return;
  }
  clearTimeout(fitSaveTimer);
  note.textContent = "Сохраняем параметры…";
  try {
    await saveFitProfile();
    note.textContent = "Параметры сохранены. Подбор по фигуре и виртуальная примерка пока не подключены.";
  } catch (error) {
    note.textContent = error.message || "Нет связи с сервером. Попробуй позже.";
  }
}
const IN_MAP = { h: "height", b: "bust", t: "waist", hp: "hips" };
function onFitClick(e) {
  const shape = e.target.closest("[data-shape]");
  if (shape) {
    fit.bodyType = shape.dataset.shape;
    syncSelectors();
    renderTryon();
    return scheduleFitSave();
  }
  const size = e.target.closest("[data-size]");
  if (size) {
    fit.size = size.dataset.size;
    syncSelectors();
    renderTryon();
    return scheduleFitSave();
  }
  const hair = e.target.closest("[data-hair]");
  if (hair) {
    fit.hair = hair.dataset.hair;
    syncSelectors();
    renderTryon();
    return scheduleFitSave();
  }
  const skin = e.target.closest("[data-skin]");
  if (skin) {
    fit.skin = +skin.dataset.skin;
    syncSelectors();
    renderTryon();
    return scheduleFitSave();
  }
}
function onFitInput(e) {
  const key = IN_MAP[e.target.dataset.in];
  if (key) {
    fit[key] = +e.target.value;
    renderTryon();
    scheduleFitSave();
    if (key === "height") markHeightSet();
  }
}
const HEIGHT_FLAG = "capsule-fit-height-set";
function markHeightSet() {
  try {
    localStorage.setItem(HEIGHT_FLAG, "1");
  } catch (_) {
  }
}
function setFitStatus(text, tone = "") {
  $$$1(".fit-ai-status").forEach((el) => {
    el.textContent = text;
    el.dataset.tone = tone;
  });
}
document.addEventListener("capsule:photo-saved", (e) => {
  if (e.detail.id && !state.photos.includes(e.detail.id)) {
    state.photos.push(e.detail.id);
    save();
  }
});
document.addEventListener("capsule:search", (e) => {
  state.found += Math.max(0, +e.detail.count || 0);
  save();
});
function mountRewards(el) {
  el.innerHTML = rewardsHTML();
  renderRewards(el);
  drawWheel(0, el);
  el.onclick = (e) => {
    if (e.target.closest("[data-invite]")) {
      navigator.clipboard?.writeText(INVITE_LINK).catch(() => {
      });
      state.invites += 1;
      save();
      renderRewards(el);
      return;
    }
    if (e.target.closest("#wheel-spin")) return spin();
  };
}
window.capsuleRewards = { mount: mountRewards };
function init() {
  const host = document.getElementById("features-root");
  if (!host) return;
  host.innerHTML = "";
  const uploadFit = document.getElementById("upload-fit");
  if (uploadFit) uploadFit.innerHTML = '<details class="fit-details"><summary>Параметры фигуры (необязательно)</summary><p class="upload-fit-intro">Введи параметры вручную. Они сохраняются в аккаунте, но пока не влияют на поиск.</p>' + fitControlsHTML() + fitPreviewHTML() + "</details>";
  syncSelectors();
  renderTryon();
  const checkSession = () => fetch("/api/me", { credentials: "same-origin" }).then((r) => r.ok ? r.json() : null).then((d) => {
    document.getElementById("rewards");
    fitLoggedIn = !!(d && d.user);
    if (fitLoggedIn) loadFitProfile();
  }).catch(() => {
    document.getElementById("rewards");
    fitLoggedIn = false;
  });
  checkSession();
  window.addEventListener("capsule:session", checkSession);
  host.addEventListener("click", (e) => {
    if (e.target.closest("#tryon-render")) return renderFit();
    onFitClick(e);
  });
  host.addEventListener("input", onFitInput);
  const dialog = document.getElementById("upload-dialog");
  if (dialog) {
    dialog.addEventListener("click", (e) => {
      if (e.target.closest("#tryon-render")) return renderFit();
      onFitClick(e);
    });
    dialog.addEventListener("input", onFitInput);
  }
}
init();
const loaderGifUrl = "/assets/capsule-loader-DEPC3TNP.gif";
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const icon = (name, extra = "") => `<svg class="icon ${extra}" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const money = (value) => `${value.toFixed(2).replace(".", ",")} BYN`;
const api = async (method, path, body, options = {}) => {
  const init2 = { method, credentials: "same-origin", headers: {}, signal: options.signal };
  if (body !== void 0) {
    init2.headers["Content-Type"] = "application/json";
    init2.body = JSON.stringify(body);
  }
  return request(path, init2, options.timeout);
};
const apiRaw = (method, path, file, signal) => request(path, { method, credentials: "same-origin", headers: { "Content-Type": file.type }, body: file, signal }, 9e4);
async function request(path, init2, timeout = 3e4) {
  const controller = new AbortController();
  const caller = init2.signal;
  const cancel = () => controller.abort();
  if (caller?.aborted) throw new DOMException("Поиск отменён.", "AbortError");
  caller?.addEventListener("abort", cancel, { once: true });
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeout);
  try {
    const res = await fetch(path, { ...init2, signal: controller.signal });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Что-то пошло не так. Попробуй позже.");
    return data;
  } catch (error) {
    if (caller?.aborted) throw new DOMException("Поиск отменён.", "AbortError");
    if (timedOut) throw new Error("Сервер не ответил вовремя. Проверь соединение и попробуй снова.");
    if (error instanceof TypeError) throw new Error("Нет связи с сервером. Попробуй позже.");
    throw error;
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener("abort", cancel);
  }
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const assetUrls = /* @__PURE__ */ Object.assign({ "/assets/about-editorial.webp": __vite_glob_0_0, "/assets/belt.webp": __vite_glob_0_1, "/assets/blouse.webp": __vite_glob_0_2, "/assets/capsule-look.webp": __vite_glob_0_3, "/assets/couple.webp": __vite_glob_0_4, "/assets/dress.webp": __vite_glob_0_5, "/assets/gray-trousers.webp": __vite_glob_0_6, "/assets/jewelry.webp": __vite_glob_0_7, "/assets/leopard-dark.webp": __vite_glob_0_8, "/assets/leopard-pink.webp": __vite_glob_0_9, "/assets/logo-512.webp": __vite_glob_0_10, "/assets/logo-light.webp": __vite_glob_0_11, "/assets/lounge.webp": __vite_glob_0_12, "/assets/mascot-bag.webp": __vite_glob_0_13, "/assets/mascot-cool.webp": __vite_glob_0_14, "/assets/mascot-form.webp": __vite_glob_0_15, "/assets/mascot-heart.webp": __vite_glob_0_16, "/assets/mascot-hello.webp": __vite_glob_0_17, "/assets/mascot-hero.webp": __vite_glob_0_18, "/assets/mascot-idea.webp": __vite_glob_0_19, "/assets/mascot-vest.webp": __vite_glob_0_20, "/assets/mens-look.webp": __vite_glob_0_21, "/assets/mood-01.webp": __vite_glob_0_22, "/assets/mood-02.webp": __vite_glob_0_23, "/assets/mood-03.webp": __vite_glob_0_24, "/assets/mood-04.webp": __vite_glob_0_25, "/assets/mood-05.webp": __vite_glob_0_26, "/assets/mood-06.webp": __vite_glob_0_27, "/assets/mood-07.webp": __vite_glob_0_28, "/assets/mood-08.webp": __vite_glob_0_29, "/assets/mood-09.webp": __vite_glob_0_30, "/assets/mood-10.webp": __vite_glob_0_31, "/assets/mood-11.webp": __vite_glob_0_32, "/assets/mood-12.webp": __vite_glob_0_33, "/assets/mood-13.webp": __vite_glob_0_34, "/assets/mood-14.webp": __vite_glob_0_35, "/assets/mood-15.webp": __vite_glob_0_36, "/assets/mood-16.webp": __vite_glob_0_37, "/assets/mood-17.webp": __vite_glob_0_38, "/assets/mood-18.webp": __vite_glob_0_39, "/assets/mood-19.webp": __vite_glob_0_40, "/assets/mood-20.webp": __vite_glob_0_41, "/assets/nails.webp": __vite_glob_0_42, "/assets/newsprint-cutout.webp": __vite_glob_0_43, "/assets/newsprint.webp": __vite_glob_0_44, "/assets/photo-similar.webp": __vite_glob_0_45, "/assets/social-dariicci.webp": __vite_glob_0_46, "/assets/social-evamarkevich.webp": __vite_glob_0_47, "/assets/social-katyushkins.webp": __vite_glob_0_48, "/assets/social-maymont.webp": __vite_glob_0_49, "/assets/social-mazhorka.webp": __vite_glob_0_50, "/assets/social-missah.webp": __vite_glob_0_51, "/assets/social-modnica.webp": __vite_glob_0_52, "/assets/social-solominsk.webp": __vite_glob_0_53, "/assets/sweater.webp": __vite_glob_0_54, "/assets/trousers.webp": __vite_glob_0_55 });
const asset = (name) => assetUrls[`/assets/${name}.webp`];
const offers = [
  { name: "Bellavka", letter: "M", color: "yellow", factor: 1 },
  { name: "Сайт бренда 16:48", letter: "16", color: "black", factor: 1.02 },
  { name: "Ramonki", letter: "R", color: "blue", factor: 1.021 },
  { name: "Wildberries", letter: "W", color: "purple", factor: 1.08 }
];
const products = {
  skirt: { id: "skirt", name: "Юбка атласная с кружевом миди", short: "Юбка миди", price: 14.6, image: "dress", category: "ОДЕЖДА · ПРИМЕР ПОИСКА", description: "Атласная юбка миди с кружевной отделкой. Пример экрана поиска товара из референса.", specs: { "Материал": "Атлас", "Длина": "Миди", "Отделка": "Кружево", "Цвет": "Молочный" }, contain: false, audience: "women" },
  sweater: { id: "sweater", name: "Свитер OGGI", short: "Свитер OGGI", price: 75.24, image: "sweater", category: "ОДЕЖДА · ПРИМЕР ИЗ ВАЙРФРЕМА", description: "Тонкий бордовый свитер — спокойный акцент для женского или мужского образа. Сравни предложения и выбери свой размер.", specs: { "Бренд": "OGGI", "Материал": "Трикотаж", "Состав": "Вискоза 70%, полиэстер 30%", "Цвет": "Бордовый", "Размеры": "XS–XL", "Сезон": "Демисезон" }, contain: true, audience: "women" },
  belt: { id: "belt", name: "Кожаный ремень", short: "Кожаный ремень", price: 70.78, image: "belt", category: "АКСЕССУАРЫ · ПРИМЕР ТОВАРА", description: "Тонкий коричневый ремень с латунной пряжкой. Завершает образ и работает и с брюками, и с платьем.", specs: { "Материал": "Кожа", "Цвет": "Коричневый", "Ширина": "2 см", "Размеры": "S–L" }, contain: true, audience: "all" },
  "gray-trousers": { id: "gray-trousers", name: "Серые брюки прямого кроя", short: "Серые брюки", price: 120.9, image: "gray-trousers", category: "ОДЕЖДА · ПРИМЕР ТОВАРА", description: "Графитовые брюки со стрелками и свободной посадкой. База для городского гардероба.", specs: { "Материал": "Костюмная ткань", "Крой": "Прямой", "Посадка": "Средняя", "Цвет": "Графитовый", "Размеры": "S–XXL" }, contain: true, audience: "men" },
  dress: { id: "dress", name: "Коктейльное платье с драпировкой", short: "То самое чёрное платье", price: 212.74, image: "dress", category: "ОДЕЖДА · ПРИМЕР ТОВАРА", description: "Лаконичный силуэт, мягкая драпировка и посадка по фигуре. Одно платье — столько поводов надеть его снова.", specs: { Material: "Текстиль", "Состав": "Полиэстер 92%, спандекс 8%", "Сезон": "Демисезон", "Цвет": "Чёрный" }, contain: false },
  blouse: { id: "blouse", name: "Блуза с кружевом", short: "Кружевная блуза", price: 129.9, image: "blouse", category: "ОДЕЖДА · ПРИМЕР ТОВАРА", description: "Полупрозрачное цветочное кружево и свободный силуэт. Носи с брюками на высокой посадке или любимыми джинсами.", specs: { "Материал": "Кружево", "Крой": "Свободный", "Сезон": "Всесезонный", "Цвет": "Чёрный" }, contain: true },
  trousers: { id: "trousers", name: "Брюки палаццо", short: "Брюки палаццо", price: 169, image: "trousers", category: "ОДЕЖДА · ПРИМЕР ТОВАРА", description: "Широкие брюки с высокой посадкой и защипами. Спокойная база для выразительного верха и любимых аксессуаров.", specs: { "Материал": "Костюмная ткань", "Посадка": "Высокая", "Длина": "Полная", "Цвет": "Чёрный" }, contain: true },
  lounge: { id: "lounge", name: "Трикотажный костюм", short: "Когда уют — это стиль", price: 239, image: "lounge", category: "ОДЕЖДА · ПРИМЕР ТОВАРА", description: "Мягкий трикотаж, укороченный джемпер и брюки свободного кроя. Комплект для неспешных выходных и долгих прогулок.", specs: { "Материал": "Трикотаж", "В комплекте": "Джемпер и брюки", "Сезон": "Прохладная погода", "Цвет": "Графитовый" }, contain: false },
  jewelry: { id: "jewelry", name: "Золотистые акценты", short: "Детали решают", price: 59.9, image: "jewelry", category: "АКСЕССУАРЫ · ПРИМЕР ТОВАРА", description: "Украшения в тёплом золотистом оттенке: немного блеска, который делает даже самый простой образ твоим.", specs: { "Тип": "Украшения", "Оттенок": "Золотистый", "Стиль": "Минимализм", "Повод": "Каждый день" }, contain: false },
  nails: { id: "nails", name: "Нежный нюдовый маникюр", short: "Маленькая радость", price: 45, image: "nails", category: "БЬЮТИ · ИДЕЯ ОБРАЗА", description: "Молочно-розовая база, миндалевидная форма и деликатный жемчужный акцент. Идея для следующей записи к мастеру.", specs: { "Форма": "Миндаль", "Покрытие": "Нюдовое", "Акцент": "Жемчужный", "Длина": "Короткая" }, contain: false, beauty: true }
};
const looks = {
  together: { id: "together", name: "Вместе в город", image: "couple", category: "КАПСУЛА · ДЛЯ НЕЁ И ДЛЯ НЕГО", description: "Согласованные бордовые акценты, светлые брюки и графит. Готовая идея для пары — или просто двух самостоятельных образов.", items: ["sweater", "belt", "gray-trousers"], audience: "all" },
  mens: { id: "mens", name: "Городской ритм", image: "mens-look", category: "КАПСУЛА · ДЛЯ НЕГО", description: "Бордовое поло, серые брюки и кожаный ремень. Спокойная база, которая работает и в офисе, и после него.", items: ["belt", "gray-trousers"], audience: "men" },
  evening: { id: "evening", name: "Вечер в городе", image: "capsule-look", category: "КАПСУЛА · 3 ВЕЩИ", description: "Кружево, чёткая линия брюк и немного золота. Образ для ужина, выставки или вечера, который хочется продлить.", items: ["blouse", "trousers", "jewelry"] },
  weekend: { id: "weekend", name: "Медленное воскресенье", image: "lounge", category: "КАПСУЛА · 2 ВЕЩИ", description: "Мягкий трикотаж и любимые украшения. Когда комфорт не требует компромиссов со стилем.", items: ["lounge", "jewelry"] },
  dress: { id: "dress", name: "Одно платье. Твой вечер.", image: "dress", category: "КАПСУЛА · 2 ВЕЩИ", description: "Чёрное платье и золотистые акценты. Всё, что нужно для красивого выхода.", items: ["dress", "jewelry"] }
};
const moods = Object.fromEntries(Array.from({ length: 20 }, (_, i) => {
  const id = `mood-${String(i + 1).padStart(2, "0")}`;
  return [id, { id, name: `Настроение дня №${i + 1}`, image: id, audience: "women" }];
}));
const socialFeed = [
  { id: "social-dariicci", username: "dariicci", likes: 22, verified: false, tone: "dark", ratio: "r34" },
  { id: "social-missah", username: "miss.ah_un", likes: 9, verified: false, tone: "light", ratio: "r34" },
  { id: "social-katyushkins", username: "w_w.katyushkins", likes: 57, verified: true, tone: "dark", ratio: "r11" },
  { id: "social-maymont", username: "maymont.story", likes: 121, verified: true, tone: "light", ratio: "rtall" },
  { id: "social-modnica", username: "modnica_green", likes: 29, verified: true, tone: "light", ratio: "r34" },
  { id: "social-solominsk", username: "solo_style_minsk", likes: 18, verified: true, tone: "light", ratio: "rtall" },
  { id: "social-mazhorka", username: "mazhorka2_shop_minsk", likes: 12, verified: true, tone: "dark", ratio: "r34" },
  { id: "social-evamarkevich", username: "evamarkevich", likes: 34, verified: false, tone: "light", ratio: "r45" }
];
socialFeed.forEach((item) => {
  moods[item.id] = { id: item.id, name: item.username, image: item.id, audience: "women" };
});
const galleryItems = socialFeed;
const saved = /* @__PURE__ */ new Set();
const catalogItems = /* @__PURE__ */ new Map();
let user = null;
let activeFilter = "all";
let authMode = "register";
let toastTimer;
let infoReturn = null;
let selectedPhoto = null;
let selectedFile = null;
let currentResults = [];
let lastDecision = null;
let exchange = null;
const ratesReady = api("GET", "/api/exchange-rates", void 0, { timeout: 8e3 }).then((data) => {
  exchange = data.rates;
}).catch(() => {
});
function bynPrice(product) {
  const rate = exchange?.rates?.[product.currency];
  return Number.isFinite(product.price) && Number.isFinite(rate) && rate > 0 ? product.price * rate : null;
}
function currencyPrice(value, currency) {
  try {
    return new Intl.NumberFormat("ru-BY", { style: "currency", currency, ...currency === "BYN" ? { minimumFractionDigits: 0, maximumFractionDigits: 0 } : {} }).format(value);
  } catch {
    return `${currency === "BYN" ? Math.round(value) : value.toFixed(2)} ${currency}`;
  }
}
const marketplaceTerms = { hoodie: "худи", dress: "платье", top: "блузка топ", sweater: "свитер", outerwear: "куртка", trousers: "брюки", shorts: "шорты", skirt: "юбка", jumpsuit: "комбинезон", swimwear: "купальник", loungewear: "домашняя одежда", sportswear: "спортивная одежда", shoes: "обувь", bag: "сумка", jewelry: "украшения", hat: "головной убор", accessory: "аксессуары" };
const colorGrammar = {
  black: ["чёрный", "чёрная", "чёрное", "чёрные"],
  white: ["белый", "белая", "белое", "белые"],
  gray: ["серый", "серая", "серое", "серые"],
  brown: ["коричневый", "коричневая", "коричневое", "коричневые"],
  beige: ["бежевый", "бежевая", "бежевое", "бежевые"],
  blue: ["синий", "синяя", "синее", "синие"],
  green: ["зелёный", "зелёная", "зелёное", "зелёные"],
  red: ["красный", "красная", "красное", "красные"],
  pink: ["розовый", "розовая", "розовое", "розовые"],
  purple: ["фиолетовый", "фиолетовая", "фиолетовое", "фиолетовые"],
  yellow: ["жёлтый", "жёлтая", "жёлтое", "жёлтые"],
  orange: ["оранжевый", "оранжевая", "оранжевое", "оранжевые"]
};
const categoryGrammar = { hoodie: 2, dress: 2, top: 0, sweater: 0, outerwear: 1, trousers: 3, shorts: 3, skirt: 1, jumpsuit: 0, swimwear: 0, loungewear: 1, sportswear: 1, shoes: 1, bag: 1, jewelry: 3, hat: 0, accessory: 3 };
function marketplaceQuery(category, audience, color) {
  const adjective = colorGrammar[color]?.[categoryGrammar[category] ?? 0];
  const term = marketplaceTerms[category] || "одежда";
  return `${adjective ? adjective + " " : ""}${term}${audience === "men" ? " для мужчин" : audience === "women" ? " для женщин" : ""}`;
}
function updateMarketplaceLinks() {
  const query = $("#marketplace-query").value.trim().slice(0, 100) || "одежда";
  const wb = new URL("https://www.wildberries.by/catalog/0/search.aspx");
  wb.searchParams.set("search", query);
  const ozon = new URL("https://www.ozon.by/search/");
  ozon.searchParams.set("text", query);
  $("#marketplace-wb").href = wb.href;
  $("#marketplace-ozon").href = ozon.href;
}
let resetToken = new URLSearchParams(location.search).get("reset");
let selectedSample = null;
let searchTimer = null;
let searchBusy = false;
let searchController = null;
let lastSearch = null;
function showToast(message) {
  const toast = $("#toast");
  clearTimeout(toastTimer);
  const open = $("dialog[open]");
  (open || document.body).append(toast);
  toast.classList.toggle("in-dialog", !!open);
  $("span", toast).textContent = message;
  toast.classList.add("show");
  toastTimer = setTimeout(() => toast.classList.remove("show"), 4600);
}
function resetToast() {
  const toast = $("#toast");
  toast.classList.remove("show", "in-dialog");
  document.body.append(toast);
}
async function loadSaved() {
  try {
    const data = await api("GET", "/api/saved");
    saved.clear();
    data.ids.forEach((id) => saved.add(id));
    (data.items || []).forEach((item) => catalogItems.set(item.id, item));
  } catch {
  }
}
async function loadSession() {
  try {
    user = (await api("GET", "/api/me")).user;
  } catch {
    user = null;
  }
  await ratesReady;
  if (user) await loadSaved();
  updateAccount();
  syncFavorites();
  renderGallery();
  if (resetToken) openResetView();
}
async function logout() {
  try {
    await api("POST", "/api/auth/logout");
  } catch {
  }
  user = null;
  saved.clear();
  updateAccount();
  syncFavorites();
  renderGallery();
  closeDialog($("#info-dialog"));
  showToast("Ты вышел из аккаунта. Сохранённое вернётся при входе.");
}
function openResetView() {
  $("#auth-form-view").hidden = true;
  $("#auth-success").hidden = true;
  $("#reset-view").hidden = false;
  $("#auth-dialog").classList.remove("is-success");
  openDialog("auth-dialog");
  $("#reset-password").focus();
}
function openDeleteAccount() {
  if (!user) {
    showToast("На сервере нет аккаунта для удаления.");
    return;
  }
  const content = $("#info-content");
  if (!$("#delete-account-form", content)) {
    content.insertAdjacentHTML("beforeend", `<form id="delete-account-form" class="delete-account-form"><h3>Удалить аккаунт</h3><p>Удалятся аккаунт, сохранённые находки и загруженные фото. Это нельзя отменить.</p><label class="field-label" for="delete-password">Текущий пароль</label><input id="delete-password" type="password" autocomplete="current-password" required minlength="8" maxlength="128"><p class="form-error" id="delete-error" role="alert" hidden></p><button class="button button-wine" type="submit">Удалить аккаунт</button></form>`);
    $("#delete-account-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const error = $("#delete-error");
      error.hidden = true;
      try {
        await api("DELETE", "/api/me", { password: $("#delete-password").value });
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
      closeDialog($("#info-dialog"));
      showToast("Аккаунт и сохранённые данные удалены.");
    });
  }
  $("#delete-password", content).focus();
}
function openDialog(id) {
  const dialog = document.getElementById(id);
  if (!dialog) return;
  $$("dialog[open]").forEach((other) => {
    if (other !== dialog) other.close();
  });
  resetToast();
  closeMobileMenu();
  closeHelper();
  if (!dialog.open) dialog.showModal();
  else $(".modal-close", dialog)?.focus({ preventScroll: true });
  document.body.classList.add("modal-open");
  dialog.scrollTop = 0;
}
function closeDialog(dialog) {
  if (dialog?.open) dialog.close();
}
function syncFavorites() {
  $$('[data-action="favorite"]').forEach((button) => {
    const isSaved = saved.has(button.dataset.id);
    const item = products[button.dataset.id] || looks[button.dataset.id] || moods[button.dataset.id];
    button.setAttribute("aria-pressed", String(isSaved));
    button.setAttribute("aria-label", `${isSaved ? "Убрать из сохранённого" : "Сохранить"}: ${item?.name || "находка"}`);
    button.title = isSaved ? "Убрать из сохранённого" : "Сохранить находку";
  });
  $$(".gallery-save-pill span").forEach((el) => {
    const id = el.closest("[data-id]").dataset.id;
    el.textContent = saved.has(id) ? "В капсуле" : "В капсулу";
  });
  $$(".saved-count").forEach((el) => {
    const changed = el.textContent !== String(saved.size);
    el.textContent = saved.size;
    el.hidden = !saved.size;
    if (changed && saved.size) {
      el.classList.remove("pop");
      void el.offsetWidth;
      el.classList.add("pop");
    }
  });
  $$(".filter-saved-count").forEach((el) => {
    el.textContent = saved.size;
  });
  $(".saved-header").setAttribute("aria-label", `Сохранённые находки: ${saved.size}`);
}
async function toggleFavorite(id) {
  if (!products[id] && !looks[id] && !moods[id] && !catalogItems.has(id) && !saved.has(id)) return;
  if (!user) {
    showToast("Войди в аккаунт, чтобы сохранять находки");
    openAuth("register");
    return;
  }
  const removing = saved.has(id);
  if (removing) saved.delete(id);
  else saved.add(id);
  syncFavorites();
  if (activeFilter === "saved") renderGallery();
  try {
    await api(removing ? "DELETE" : "PUT", `/api/saved/${encodeURIComponent(id)}`);
    showToast(removing ? "Находка убрана из сохранённого" : "Твоя находка сохранена. Ищи её в ♡");
  } catch (error) {
    if (removing) saved.add(id);
    else saved.delete(id);
    syncFavorites();
    if (activeFilter === "saved") renderGallery();
    showToast(error.message);
  }
}
function favoriteButton(id, extra = "") {
  return `<button class="icon-button favorite-button ${extra}" data-action="favorite" data-id="${id}" aria-pressed="${saved.has(id)}" aria-label="Сохранить находку">${icon("heart")}</button>`;
}
function renderGallery() {
  const gallery = $("#gallery");
  if (!gallery) return;
  if (activeFilter === "saved") {
    const actual = [...saved].map((id) => catalogItems.get(id)).filter(Boolean);
    const social = galleryItems.filter((item) => saved.has(item.id));
    const unavailable = [...saved].filter((id) => !catalogItems.has(id) && !products[id] && !looks[id] && !moods[id]);
    const missing = unavailable.map((id) => `<article class="result-card"><div class="result-info"><h3>Товар больше не доступен в каталоге</h3><div class="result-bottom"><button class="text-link" data-action="favorite" data-id="${escapeHTML(id)}">Удалить из сохранённого</button></div></div></article>`).join("");
    gallery.innerHTML = actual.map(realProductCard).join("") + missing + social.map((item) => `<article class="social-card"><div class="social-media"><button class="social-photo r34" data-action="mood" data-id="${escapeHTML(item.id)}"><img src="${asset(item.id)}" alt="${escapeHTML(item.username)}"></button><button class="social-save" data-action="favorite" data-id="${escapeHTML(item.id)}">Убрать</button></div><div class="social-footer">${escapeHTML(item.username)}</div></article>`).join("") || "<p>Здесь появятся сохранённые находки.</p>";
    const count2 = $("#gallery-count");
    if (count2) count2.textContent = `${actual.length + social.length + unavailable.length} находок`;
    syncFavorites();
    return;
  }
  gallery.innerHTML = galleryItems.map((item, index) => {
    const isSaved = saved.has(item.id);
    const badge = item.verified ? icon("verified", "social-badge") : icon("person", "social-badge");
    return `<article class="social-card tone-${item.tone}" style="animation-delay:${Math.min(index, 7) * 45}ms">
      <div class="social-media">
        <button class="social-photo ${item.ratio}" data-action="mood" data-id="${item.id}" aria-label="Открыть образ ${escapeHTML(item.username)}"><img src="${asset(item.id)}" alt="Образ ${escapeHTML(item.username)}" loading="lazy"></button>
        <button class="social-save" data-action="favorite" data-id="${item.id}" aria-pressed="${isSaved}"><span>+ В капсулу</span></button>
      </div>
      <div class="social-footer">
        <div class="social-user">${badge}<span class="social-username">${escapeHTML(item.username)}</span><span class="social-likes">${icon("heart")}${item.likes}</span></div>
        <button class="social-view" data-action="mood" data-id="${item.id}">${icon("search")}Просмотреть</button>
      </div>
    </article>`;
  }).join("");
  const count = $("#gallery-count");
  if (count) count.textContent = `${galleryItems.length} образов`;
  syncFavorites();
}
function setFilter(filter, scroll = false) {
  if (filter === "saved" && activeFilter === "saved") filter = "all";
  activeFilter = filter;
  renderGallery();
  if (scroll) $("#inspiration").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth", block: "start" });
}
const compareProducts = {
  sweater: { title: "Свитер OGGI", query: "свитер OGGI бордовый", specs: [["Бренд", "OGGI"], ["Состав", "Вискоза 70%, полиэстер 30%"], ["Размеры", "XS · S · M · L · XL"], ["Цвет", "Бордовый"]], offers: [["Wildberries", "W", "purple", 75.24], ["Ozon", "O", "blue", 86.78], ["Lamoda", "L", "black", 102.03]] },
  belt: { title: "Кожаный ремень", query: "ремень кожаный коричневый", specs: [["Материал", "Кожа"], ["Ширина", "2 см"], ["Размеры", "S · M · L"], ["Цвет", "Коричневый"]], offers: [["Wildberries", "W", "purple", 70.78], ["Ozon", "O", "blue", 79.4], ["Lamoda", "L", "black", 89]] },
  "gray-trousers": { title: "Серые брюки", query: "брюки серые прямые со стрелками", specs: [["Крой", "Прямой"], ["Посадка", "Средняя"], ["Размеры", "S · M · L · XL · XXL"], ["Цвет", "Графитовый"]], offers: [["Wildberries", "W", "purple", 120.9], ["Ozon", "O", "blue", 132.5], ["Lamoda", "L", "black", 149]] },
  skirt: { title: "Юбка атласная с кружевом миди", query: "юбка атласная с кружевом миди", photo: "/assets/compare-skirt-model.jpg", thumbs: [1, 2, 3, 4, 5].map((i) => `/assets/skirt-offer-${i}.jpg`), specs: [["Материал", "Атлас"], ["Длина", "Миди"], ["Отделка", "Кружево"], ["Цвет", "Молочный"]], offers: [["Магазин 1", "1", "yellow", 14.6], ["Магазин 2", "2", "blue", 75.12], ["Магазин 3", "3", "black", 81.15], ["Магазин 4", "4", "purple", 157.44], ["Магазин 5", "5", "yellow", 229.99]] }
};
let selectedOffer = null;
function openCompare(id) {
  const data = compareProducts[id];
  const product = products[id];
  if (!data || !product) return;
  const min = Math.min(...data.offers.map((o) => o[3]));
  const max = Math.max(...data.offers.map((o) => o[3]));
  const photo = data.photo || asset("couple");
  const isLook = !data.photo;
  const hotspots = isLook ? `<button class="hotspot hotspot-sweater" data-action="compare" data-id="sweater" aria-pressed="${id === "sweater"}" aria-label="Показать свитер OGGI">${icon("heart")}</button><button class="hotspot hotspot-belt" data-action="compare" data-id="belt" aria-pressed="${id === "belt"}" aria-label="Показать кожаный ремень">${icon("heart")}</button><button class="hotspot hotspot-gray-trousers" data-action="compare" data-id="gray-trousers" aria-pressed="${id === "gray-trousers"}" aria-label="Показать серые брюки">${icon("heart")}</button>` : "";
  const hint = isLook ? '<span class="compare-photo-label">Нажимай на сердечки, чтобы переключать вещи в образе.</span>' : "";
  $("#compare-content").innerHTML = `<div class="compare-kicker">ПРИМЕР ИЗ ВАЙРФРЕМА · ЦЕНЫ ИЛЛЮСТРАТИВНЫЕ</div><div class="compare-layout"><div class="compare-photo"><img src="${photo}" alt="${escapeHTML(data.title)}">${hotspots}${hint}</div><div class="compare-copy"><div class="compare-product-heading"><img src="${data.thumbs ? data.thumbs[0] : asset(product.image)}" alt=""><div><div class="section-index">НАЙДЕНО ПО ОБРАЗУ</div><h2 id="compare-title">${escapeHTML(data.title)}</h2></div></div><dl class="compare-specs">${data.specs.map(([k, v]) => `<div><dt>${escapeHTML(k)}</dt><dd>${escapeHTML(v)}</dd></div>`).join("")}</dl><div class="compare-query">${icon("search")}<span>Поиск товара: ${escapeHTML(data.query)}</span></div><div class="compare-offers-heading"><h3>Сравниваем предложения</h3><span>Разница до ${money(max - min)}</span></div><div class="compare-offers">${data.offers.map(([name, letter, color, price], i) => `<article class="compare-offer ${i === 0 ? "best" : ""}"><span class="store-avatar store-${color}">${letter}</span><span class="compare-offer-name">${escapeHTML(name)}</span><strong>${money(price)}</strong><small>${i === 0 ? "Лучшая цена в примере" : "Демо-предложение"}</small><button data-action="offer" data-id="${id}" data-store="${escapeHTML(name)}">Подробнее ${icon("arrow")}</button></article>`).join("")}</div><div class="compare-actions"><button class="button button-wine" data-action="favorite" data-id="${id}" aria-pressed="${saved.has(id)}">${icon("heart")}<span>${saved.has(id) ? "В капсуле" : "Сохранить вещь"}</span></button><button class="button button-outline" data-action="look" data-id="together">Весь образ ${icon("arrow")}</button></div><div class="compare-switcher" role="group" aria-label="Выбрать вещь">${Object.keys(compareProducts).map((key) => `<button data-action="compare" data-id="${key}" aria-pressed="${key === id}">${escapeHTML(products[key].short)}</button>`).join("")}</div></div></div><p class="demo-notice">${icon("shield")}Это демонстрация экрана из вайрфрейма. Цены, наличие и переходы в магазины не подключены к реальным каталогам.</p>`;
  const wasOpen = $("#compare-dialog").open;
  openDialog("compare-dialog");
  syncFavorites();
  if (wasOpen) $(`.compare-switcher [data-id="${id}"]`)?.focus({ preventScroll: true });
}
function setAudience(audience) {
  renderGallery();
}
function openMood(id) {
  const mood = moods[id];
  if (!mood) return;
  $("#product-content").innerHTML = `<div class="product-detail"><img class="mood-detail-photo" src="${asset(mood.image)}" alt="${escapeHTML(mood.name)}"><div class="product-detail-copy"><div class="section-index">МУДБОРД · ИЗ ПРЕЗЕНТАЦИИ</div><h2 id="product-title">${escapeHTML(mood.name)}</h2><p class="product-detail-description">Образ для вдохновения. Сохрани настроение в свою капсулу или попробуй найти похожие вещи по фото.</p><div class="product-detail-actions"><button class="button button-wine" data-action="upload">${icon("upload")}Найти похожее</button>${favoriteButton(id)}</div><p class="demo-notice">Изображение из предоставленного мудборда. Товары и цены не привязаны к этому фото.</p></div></div>`;
  openDialog("product-dialog");
  syncFavorites();
}
function openProduct(id) {
  if (compareProducts[id]) {
    openCompare(id);
    return;
  }
  const product = products[id];
  if (!product) return;
  const productOffers = offers.map((offer) => ({ ...offer, price: Math.round(product.price * offer.factor * 100) / 100 })).sort((a, b) => a.price - b.price);
  $("#product-content").innerHTML = `<div class="product-detail"><div class="product-detail-photo ${product.contain ? "contain" : ""}"><img src="${asset(product.image)}" alt="${escapeHTML(product.name)}"><span>Фото и товар — пример</span></div><div class="product-detail-copy"><div class="section-index">${product.category}</div><h2 id="product-title">${escapeHTML(product.name)}</h2><div class="product-detail-price">от ${money(product.price)}</div><p class="product-detail-description">${escapeHTML(product.description)}</p><dl class="product-detail-specs">${Object.entries(product.specs).map(([key, value]) => `<div><dt>${escapeHTML(key)}</dt><dd>${escapeHTML(value)}</dd></div>`).join("")}</dl><div class="product-detail-actions"><button class="button button-wine" data-action="similar" data-id="${id}">${icon("search")}${product.beauty ? "Попробовать поиск" : "Найти похожее"}</button>${favoriteButton(id)}</div><button class="text-link" data-action="look" data-id="${id === "blouse" || id === "trousers" ? "evening" : id === "lounge" ? "weekend" : "dress"}">Посмотреть готовый образ ${icon("arrow")}</button></div></div><h3 class="offer-heading">${product.beauty ? "Пример стоимости услуги" : "Сравниваем предложения"}<span>${product.beauty ? "Цена зависит от мастера" : "4 предложения · демо-цены"}</span></h3>${product.beauty ? "" : `<div class="offer-table">${productOffers.map((offer, index) => `<div class="offer-row ${index === 0 ? "best" : ""}"><span class="store-avatar store-${offer.color}">${offer.letter}</span><span class="offer-name">${offer.name}</span>${index === 0 ? '<span class="offer-badge">Лучшая цена в примере</span>' : ""}<strong>${money(offer.price)}</strong></div>`).join("")}</div>`}<p class="demo-notice">${icon("shield")}Цены, названия магазинов и характеристики показаны для демонстрации. Это не актуальные предложения и не ссылки на покупку.</p>`;
  openDialog("product-dialog");
  syncFavorites();
}
function openLook(id) {
  const look = looks[id];
  if (!look) return;
  const total = look.items.reduce((sum, item) => sum + products[item].price, 0);
  $("#product-content").innerHTML = `<div class="product-detail"><div class="product-detail-photo"><img src="${asset(look.image)}" alt="${escapeHTML(look.name)}"><span>Собрано с любовью к деталям</span></div><div class="product-detail-copy"><div class="section-index">${look.category}</div><h2 id="product-title">${escapeHTML(look.name)}</h2><p class="product-detail-description">${escapeHTML(look.description)}</p><div class="look-products">${look.items.map((id2) => {
    const p = products[id2];
    return `<button class="look-product" data-action="product" data-id="${id2}"><img src="${asset(p.image)}" alt=""><span><strong>${escapeHTML(p.short)}</strong><small>от ${money(p.price)}</small></span>${icon("chevron")}</button>`;
  }).join("")}</div><div class="look-total"><span>Весь образ — от</span><strong>${money(total)}</strong></div><div class="product-detail-actions"><button class="button button-wine" data-action="favorite" data-id="${id}" aria-pressed="${saved.has(id)}">${icon("heart")}<span>${saved.has(id) ? "Образ сохранён" : "Сохранить капсулу"}</span></button></div><button class="text-link" data-action="upload">А что, если найти по фото? ${icon("arrow")}</button></div></div><p class="demo-notice">Иллюстративная капсула. Изображения созданы для макета, цены являются примером.</p>`;
  openDialog("product-dialog");
  syncFavorites();
  const saveText = $('#product-content [data-action="favorite"] span');
  if (saveText) saveText.textContent = saved.has(id) ? "Образ сохранён" : "Сохранить капсулу";
}
function updateAccount() {
  window.dispatchEvent(new Event("capsule:session"));
  $("#account-button").innerHTML = user ? `${escapeHTML(user.name.slice(0, 14))} ${icon("heart")}` : `Войти`;
  $("#account-button").dataset.action = user ? "account" : "login";
  $("#account-button").setAttribute("aria-label", user ? `Аккаунт: ${user.name}` : "Войти в CAPSULE");
  document.querySelectorAll(".footer-login").forEach((b) => {
    b.style.display = user ? "none" : "";
  });
}
function setAuthMode(mode) {
  authMode = mode;
  $("#auth-form").reset();
  $("#auth-error").hidden = true;
  $("#auth-title").textContent = mode === "register" ? "Регистрация" : "С возвращением";
  $(".auth-submit span").textContent = mode === "register" ? "Зарегистрироваться" : "Войти";
  $("#auth-switch").textContent = mode === "register" ? "У меня уже есть аккаунт" : "Хочу создать аккаунт";
  $("#auth-forgot").hidden = mode !== "login";
  $("#auth-password").autocomplete = mode === "register" ? "new-password" : "current-password";
  $("#auth-password").placeholder = mode === "register" ? "Придумайте пароль (Password)" : "Ваш пароль (Password)";
  $("#consent-label").hidden = mode !== "register";
  $("#auth-consent").required = mode === "register";
  $("#auth-consent").checked = false;
  $("#auth-password").type = "password";
  $(".password-toggle").setAttribute("aria-pressed", "false");
  $(".password-toggle").setAttribute("aria-label", "Показать пароль");
}
function openAuth(mode = "register") {
  $("#auth-dialog").classList.remove("is-success");
  $("#auth-form-view").hidden = false;
  $("#auth-success").hidden = true;
  setAuthMode(mode);
  openDialog("auth-dialog");
}
async function submitAuth(event) {
  event.preventDefault();
  const email = $("#auth-email").value.trim().toLowerCase();
  const password = $("#auth-password").value;
  const error = $("#auth-error");
  error.hidden = true;
  if (password.length < 8) {
    error.textContent = "Пароль должен содержать не менее 8 символов.";
    error.hidden = false;
    $("#auth-password").focus();
    return;
  }
  const submit = $(".auth-submit");
  submit.disabled = true;
  try {
    const data = authMode === "register" ? await api("POST", "/api/auth/register", { email, password, consent: $("#auth-consent").checked }) : await api("POST", "/api/auth/login", { email, password });
    user = data.user;
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
    $("#auth-password").focus();
    return;
  } finally {
    submit.disabled = false;
  }
  await loadSaved();
  const name = user.name;
  $("#auth-password").value = "";
  $("#auth-form").reset();
  updateAccount();
  syncFavorites();
  renderGallery();
  $("#auth-form-view").hidden = true;
  $("#auth-dialog").classList.add("is-success");
  $("#auth-success").hidden = false;
  $("#auth-success-text").textContent = `${name}, пусть здесь будет всё, что тебе нравится.`;
  $("#auth-success .demo-notice").textContent = "Аккаунт готов. Сохранённые находки теперь доступны на любом устройстве.";
  $("#auth-dialog").setAttribute("aria-labelledby", "auth-success-title");
  $("#auth-success h2").id = "auth-success-title";
  $("#auth-success .button").focus();
}
async function requestPasswordReset() {
  const error = $("#auth-error");
  const email = $("#auth-email").value.trim().toLowerCase();
  error.hidden = true;
  if (!email) {
    error.textContent = "Введи почту, на которую зарегистрирован аккаунт.";
    error.hidden = false;
    $("#auth-email").focus();
    return;
  }
  try {
    await api("POST", "/api/auth/forgot", { email });
    error.textContent = "Если аккаунт с такой почтой есть, мы отправили ссылку для нового пароля.";
  } catch (failure) {
    error.textContent = failure.message;
  }
  error.hidden = false;
}
async function submitNewPassword(event) {
  event.preventDefault();
  const error = $("#reset-error");
  const password = $("#reset-password").value;
  error.hidden = true;
  if (password.length < 8) {
    error.textContent = "Пароль должен содержать не менее 8 символов.";
    error.hidden = false;
    return;
  }
  try {
    await api("POST", "/api/auth/reset", { token: resetToken, password });
    resetToken = null;
    history.replaceState(null, "", location.pathname);
    $("#reset-form").reset();
    $("#reset-view").hidden = true;
    $("#auth-form-view").hidden = false;
    setAuthMode("login");
    $("#auth-error").textContent = "Пароль обновлён. Войди с новым паролем.";
    $("#auth-error").hidden = false;
    $("#auth-email").focus();
  } catch (failure) {
    error.textContent = failure.message;
    error.hidden = false;
  }
}
const sponsors = {
  shevchik: { name: "Шевчик", handle: "@shevchik.store", instagram: "https://www.instagram.com/shevchik.store", site: "", logo: "/assets/sponsor4-tight.png" },
  modnica: { name: "MODница", handle: "@modnica_green", instagram: "https://www.instagram.com/modnica_green", site: "", logo: "/brands/mod-tight.png" },
  lydress: { name: "Love Yourself", handle: "@ly_dress.by", instagram: "https://www.instagram.com/ly_dress.by", site: "", logo: "/assets/sponsor1-tight.png" },
  solo: { name: "SOLO", handle: "@solo_style_minsk", instagram: "https://www.instagram.com/solo_style_minsk", site: "", logo: "/assets/sponsor2-tight.png" },
  mazhorka: { name: "МаЖорКА", handle: "@mazhorka2_shop_minsk", instagram: "https://www.instagram.com/mazhorka2_shop_minsk", site: "", logo: "/assets/sponsor6-tight.png" },
  time1648: { name: "16:48", handle: "@1648.style", instagram: "https://www.instagram.com/1648.style", site: "", logo: "/brands/time-1648-wine.png" },
  kejt: { name: "Кейт Ушал", handle: "@w_w.katyushkins", instagram: "https://www.instagram.com/w_w.katyushkins", site: "", logo: "/assets/sponsor5-tight.png" },
  maymont: { name: "Maymont", handle: "@maymont.story", instagram: "https://www.instagram.com/maymont.story", site: "https://maymont.by", logo: "/assets/sponsor3-tight.png" },
  morcilini: { name: "Morcilini", handle: "@morcilini", instagram: "https://www.instagram.com/morcilini", site: "https://morcilini.com", logo: "" }
};
const igIcon = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.9"/></svg>';
function sponsorLinks(s) {
  return `<div class="sponsor-links"><a class="button button-wine" href="${s.instagram}" target="_blank" rel="noopener">${igIcon}Instagram</a>${s.site ? `<a class="button button-outline" href="${s.site}" target="_blank" rel="noopener">${icon("link")}Сайт</a>` : ""}</div>`;
}
function openSponsor(id) {
  const s = sponsors[id];
  if (!s) {
    openInfo("brands");
    return;
  }
  $("#info-title").textContent = s.name;
  $("#info-content").innerHTML = `<div class="sponsor-modal">${s.logo ? `<img class="sponsor-modal-logo" src="${s.logo}" alt="${escapeHTML(s.name)}">` : ""}<p class="sponsor-handle">${escapeHTML(s.handle.replace(/^@/, ""))}</p><p class="sponsor-note">Смотри коллекции и образы бренда — переходи в Instagram${s.site ? " или на сайт" : ""}.</p>${sponsorLinks(s)}</div>`;
  openDialog("info-dialog");
}
function openInfo(type) {
  const current = $("dialog[open]");
  infoReturn = current && ["auth-dialog", "compare-dialog"].includes(current.id) ? current.id : null;
  let title = "";
  let content = "";
  if (type === "privacy") {
    title = "Политика конфиденциальности";
    content = `<p><strong>CAPSULE — демонстрационный проект и информационный посредник.</strong> Мы не продаём товары, не принимаем оплату, не оформляем заказы и не являемся стороной сделок с магазинами или маркетплейсами.</p><p>Полная официальная политика описывает состав данных, цели обработки, локальное хранение, права пользователя, ограничения ответственности и порядок удаления данных.</p><p><a class="button button-outline" href="/privacy.html" target="_blank" rel="noopener">Открыть полную политику</a></p><h3>Что хранится на сервере</h3><ul><li>Имя и почта аккаунта; пароль хранится только в виде хеша (bcrypt).</li><li>Список сохранённых образов и вещей.</li><li>Загруженные фото (до 30 штук, не дольше 30 дней).</li><li>Сессия входа в виде хеша, срок действия 30 дней.</li></ul><h3>Что происходит с фото</h3><p>Фото, которое ты загружаешь, сохраняется на сервере CAPSULE и доступно только тебе. Оно удаляется через 30 дней или сразу, если удалишь его или аккаунт. Распознавание не подключено: результаты поиска — заранее подготовленная подборка.</p><h3>Как удалить данные</h3><p>Нажми ниже, чтобы удалить аккаунт, сохранённые находки и загруженные фото. Для подтверждения понадобится пароль.</p><button class="button button-outline" data-action="clear-data">Удалить мои данные ${icon("shield")}</button>`;
  } else if (type === "about") {
    title = "Про стиль. И про тебя.";
    content = `<p>CAPSULE — концепт сервиса, в котором любимая вещь находится по фото, предложения магазинов собираются в одном экране, а готовые образы помогают увидеть новые сочетания.</p><h3>Что уже можно попробовать</h3><ul><li>Адаптивный сайт на телефоне и компьютере.</li><li>Демонстрационную загрузку фото и подборку товаров.</li><li>Карточки товаров, сравнение цен и готовые капсулы.</li><li>Сохранение находок в аккаунте.</li></ul><p>Логотип и фавикон созданы на основе предоставленного изображения. Маскот и фотографии одежды — иллюстрации к концепту.</p><p>Для запуска настоящего сервиса понадобятся сервер, авторизация, подключение каталогов магазинов и поиск по изображениям.</p>`;
  } else if (type === "contact") {
    title = "Связаться с CAPSULE";
    content = `<p>Социальные сети и почта проекта появятся после запуска. Сейчас сайт — демонстрационная версия концепции.</p><p>Пока можно посмотреть, как устроен сервис, и попробовать поиск, сравнение и сохранение находок.</p><button class="button button-wine" data-action="upload">Попробовать поиск ${icon("arrow")}</button>`;
  } else if (type === "offer" && selectedOffer) {
    const { product, store, price } = selectedOffer;
    title = `${store} · демо-предложение`;
    content = `<p><strong>${escapeHTML(product)}</strong> — ${money(price)}.</p><p>Это иллюстративная цена из макета. Переход в ${escapeHTML(store)} и оформление заказа пока не подключены.</p><p>В рабочей версии здесь будет ссылка на карточку товара в магазине, актуальная цена, наличие и условия доставки.</p><button class="button button-outline" data-close>Вернуться к сравнению</button>`;
  } else if (type === "brands") {
    title = "Любимые магазины. Одно место.";
    content = `<p>В концепции CAPSULE вещи можно искать по фото и сравнивать между маркетплейсами и брендами. На витрине показаны примеры названий из презентации.</p><h3>Что планируется</h3><ul><li>Подключение каталогов маркетплейсов и локальных брендов.</li><li>Единая карточка товара с ценой, составом, размерами и отзывами.</li><li>Переход в магазин для покупки.</li></ul><p>Сейчас это демонстрация интерфейса: партнёрские подключения и актуальные каталоги не активны.</p><button class="button button-wine" data-action="compare" data-id="sweater">Посмотреть пример сравнения ${icon("arrow")}</button>`;
  } else if (type === "faq") {
    title = "Вопросы и ответы";
    content = `<div class="info-list"><div><strong>Это настоящий поиск по фото?</strong><p>Да. По фото ищем визуально похожие товары в каталоге Livostyle. Совпадения могут быть неточными.</p></div><div><strong>Цены актуальные?</strong><p>Цены из каталога пересчитаны в белорусские рубли по курсу НБ РБ и могут устареть. Итоговую цену и доставку проверяй в магазине.</p></div><div><strong>Можно сохранять образы?</strong><p>Да. Находки хранятся в твоём аккаунте на сервере CAPSULE, поэтому доступны после входа с любого устройства.</p></div><div><strong>Есть мужские образы?</strong><p>Да. В ленте есть фильтр «Для него», а в капсулах — мужские и парные образы.</p></div></div>`;
  } else if (type === "delivery" || type === "returns") {
    title = "Доставка и возврат";
    content = `<p>CAPSULE — витрина и помощник по выбору, а не магазин. В рабочей версии покупка, доставка и возврат будут оформляться на стороне магазина-партнёра.</p><button class="button button-outline" data-action="compare" data-id="sweater">Посмотреть пример товара ${icon("arrow")}</button>`;
  } else if (type === "sizes") {
    title = "Размеры";
    content = `<p>В карточках товаров показаны примерные размерные ряды. Перед покупкой сверяйся с таблицей конкретного бренда.</p><div class="info-list"><div><strong>Женские образы</strong><p>Обычно XS–XL. Состав и посадка указаны в характеристиках.</p></div><div><strong>Мужские образы</strong><p>Обычно S–XXL. Обращай внимание на крой и посадку.</p></div></div><p>В деморежиме размерные таблицы брендов не подключены.</p>`;
  } else if (type === "partners" || type === "ads" || type === "integrations") {
    title = type === "partners" ? "Стать партнёром" : type === "ads" ? "Реклама в CAPSULE" : "Интеграции и API";
    content = `<p>${type === "partners" ? "Бренды и магазины смогут подключать каталоги и получать переходы заинтересованной аудитории." : type === "ads" ? "Реклама в Capsule работает на основе бесшовной интеграции вашего контента в интерактивную визуальную ленту платформы. Вы предоставляете эстетичные фотографии своих коллекций, на которых наши специалисты отмечают конкретные элементы одежды (например, брюки, свитер или аксессуары). Когда пользователь кликает по интерактивному тегу на фото, он мгновенно видит актуальную стоимость вещи и перенаправляется по прямой ссылке на ваш сайт или в профиль для быстрого оформления покупки. Это полностью исключает навязчивые баннеры, превращая рекламу в естественную и полезную рекомендацию." : "Планируется подключение каталогов магазинов, цен и наличия через API."}</p>${type === "partners" ? '<div class="footer-socials" style="margin:18px 0"><a href="https://instagram.com" target="_blank" rel="noopener" aria-label="Instagram"><svg class="icon" viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.8"/></svg></a><a href="https://www.tiktok.com" target="_blank" rel="noopener" aria-label="TikTok"><svg class="icon" viewBox="0 0 24 24"><path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.5 2.8 2.4 4.5 5 4.8"/></svg></a><a href="mailto:hello@capsule.by" aria-label="Почта"><svg class="icon" viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg></a></div>' : ""}
    <button class="button button-outline" data-action="about">О проекте ${icon("arrow")}</button>`;
  } else if (type === "terms") {
    title = "Пользовательское соглашение";
    content = `<p><strong>CAPSULE — демонстрационный прототип и информационный посредник.</strong> Сайт не продаёт товары, не принимает оплату, не оформляет заказы и не гарантирует актуальность цен, наличия или условий магазинов.</p><p>Изображения, товары, цены и отзывы используются как иллюстрации концепции. Названия брендов приведены как примеры и не означают партнёрства. Сделки с магазинами и маркетплейсами совершаются без участия CAPSULE.</p><p><a class="button button-outline" href="/terms.html" target="_blank" rel="noopener">Открыть полное соглашение</a></p><p>Аккаунт, сохранённые находки и загруженные фото хранятся на сервере CAPSULE. Их можно удалить в разделе конфиденциальности.</p>`;
  } else if (type === "account" && user) {
    title = "Твоя маленькая капсула";
    content = `<div class="account-summary"><img src="${asset("mascot-cool")}" alt="Маскот CAPSULE"><div><strong>${escapeHTML(user.name)}</strong><small>${escapeHTML(user.email)}</small><small>Сохранено находок: ${saved.size}</small></div></div><p>Здесь живут образы, которые тебе понравились. Возвращайся к ним, когда захочется немного вдохновения.</p><div class="account-actions"><button class="button button-wine" data-action="saved">Мои находки ${icon("heart")}</button><button class="button button-outline" data-action="logout">Выйти из аккаунта</button></div><p class="demo-notice">Аккаунт и находки хранятся на сервере CAPSULE. Пароль в виде хеша.</p>`;
  }
  $("#info-title").textContent = title;
  $("#info-content").innerHTML = content;
  if (type === "account" && user && window.capsuleRewards) window.capsuleRewards.mount($("#info-content"));
  openDialog("info-dialog");
}
function clearUpload() {
  document.querySelectorAll(".fit-ai-status").forEach((el) => {
    el.textContent = "";
  });
  if (selectedPhoto?.url) URL.revokeObjectURL(selectedPhoto.url);
  selectedPhoto = null;
  selectedFile = null;
  selectedSample = null;
  $("#photo-input").value = "";
  $("#upload-preview").hidden = true;
  $("#upload-placeholder").hidden = false;
  $("#drop-zone").classList.remove("has-photo");
  $("#preview-image").removeAttribute("src");
  $("#search-photo").disabled = true;
  $("#upload-error").hidden = true;
  $$("[data-sample]").forEach((button) => button.classList.remove("selected"));
}
function resetUpload() {
  $("#search-category").value = "";
  $("#search-audience").value = "auto";
  $("#search-color").value = "auto";
  clearTimeout(searchTimer);
  searchController?.abort();
  searchController = null;
  searchBusy = false;
  $("#cancel-search").hidden = true;
  $("#search-status").hidden = true;
  clearUpload();
  $("#upload-start").hidden = false;
  $("#upload-results").hidden = true;
  $("#search-photo").innerHTML = `${icon("search")}<span>Найти похожие вещи</span>`;
  $("#upload-dialog").setAttribute("aria-labelledby", "upload-title");
}
function openUpload() {
  resetUpload();
  openDialog("upload-dialog");
}
function chooseSample(id) {
  const product = products[id] || products.dress;
  clearUpload();
  selectedSample = product.id;
  $("#search-category").value = { sweater: "sweater", dress: "dress", blouse: "top" }[id] || "";
  $("#search-audience").value = "women";
  selectedPhoto = { url: asset(product.image), name: product.name, sample: true };
  $("#preview-image").src = selectedPhoto.url;
  $("#preview-filename").textContent = `Пример: ${product.name}`;
  $("#upload-placeholder").hidden = true;
  $("#upload-preview").hidden = false;
  $("#drop-zone").classList.add("has-photo");
  $("#search-photo").disabled = false;
  $$("[data-sample]").forEach((button) => button.classList.toggle("selected", button.dataset.sample === id));
}
function acceptPhoto(file) {
  if (!file) return;
  const error = $("#upload-error");
  error.hidden = true;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    error.textContent = "Выбери изображение в формате JPG, PNG или WebP.";
    error.hidden = false;
    return;
  }
  if (file.size > 10 * 1024 * 1024) {
    error.textContent = "Фото больше 10 МБ. Выбери файл поменьше.";
    error.hidden = false;
    return;
  }
  if (file.size === 0) {
    error.textContent = "Этот файл пуст. Попробуй другое фото.";
    error.hidden = false;
    return;
  }
  clearUpload();
  const url = URL.createObjectURL(file);
  const testImage = new Image();
  testImage.onload = () => {
    if ($("#upload-dialog").open && !searchBusy) {
      selectedPhoto = { url, name: file.name, sample: false };
      selectedFile = file;
      document.dispatchEvent(new CustomEvent("capsule:photo", { detail: { url, sample: false } }));
      $("#preview-image").src = url;
      $("#preview-filename").textContent = file.name;
      $("#upload-placeholder").hidden = true;
      $("#upload-preview").hidden = false;
      $("#drop-zone").classList.add("has-photo");
      $("#search-photo").disabled = false;
    } else URL.revokeObjectURL(url);
  };
  testImage.onerror = () => {
    URL.revokeObjectURL(url);
    error.textContent = "Не удалось прочитать изображение. Попробуй другой файл.";
    error.hidden = false;
  };
  testImage.src = url;
}
async function ensureSearchPhotoUploaded(signal) {
  if (selectedPhoto?.photoId) return selectedPhoto.photoId;
  const uploaded = await apiRaw("POST", "/api/photos", selectedFile, signal);
  if (selectedPhoto) selectedPhoto.photoId = uploaded.id;
  document.dispatchEvent(new CustomEvent("capsule:photo-saved", { detail: { id: uploaded.id } }));
  return uploaded.id;
}
async function startSearch() {
  if (!selectedPhoto || searchBusy) return;
  const error = $("#upload-error");
  error.hidden = true;
  const category = $("#search-category").value;
  const audience = $("#search-audience").value;
  const color = $("#search-color").value;
  if (!category) {
    error.textContent = "Выбери, какую вещь ищем: например, худи или платье.";
    error.hidden = false;
    $("#search-category").focus();
    return;
  }
  if (!selectedPhoto.sample && !user) {
    showToast("Войди в аккаунт, чтобы искать по своему фото. Фото сохранится только в нём.");
    openAuth("register");
    return;
  }
  searchBusy = true;
  const controller = new AbortController();
  searchController = controller;
  $("#cancel-search").hidden = false;
  $("#search-status").hidden = false;
  $("#search-status").textContent = "Соединяемся с сервером…";
  lastSearch = { ...selectedPhoto };
  const startedAt = Date.now();
  $("#search-photo").disabled = true;
  $("#search-photo").innerHTML = `<img class="loader-gif" src="${loaderGifUrl}" alt="" aria-hidden="true"><span>Собираем подборку…</span>`;
  let searchResponse;
  try {
    const capabilities = await api("GET", "/api/search-capabilities", void 0, { signal: controller.signal });
    if (capabilities.mode === "browser") {
      $("#search-photo span").textContent = "Загружаем модель и ищем…";
      $("#search-status").textContent = lastSearch.sample ? "Готовим поиск…" : "Сохраняем фото в аккаунте…";
      const photoKey = lastSearch.sample ? `sample:${selectedSample}` : await ensureSearchPhotoUploaded(controller.signal);
      const { searchInBrowser } = await __vitePreload(async () => {
        const { searchInBrowser: searchInBrowser2 } = await import("./browser-search-Butt52Wt.js");
        return { searchInBrowser: searchInBrowser2 };
      }, true ? [] : void 0);
      searchResponse = await searchInBrowser(lastSearch.sample ? lastSearch.url : selectedFile, category, audience, color, photoKey, { signal: controller.signal, onProgress: (message) => {
        if (!controller.signal.aborted) $("#search-status").textContent = message;
      } });
    } else if (capabilities.mode === "server" && lastSearch.sample) {
      searchResponse = await api("POST", "/api/search", { sampleId: selectedSample, category, audience, color }, { signal: controller.signal });
    } else if (capabilities.mode === "server") {
      const photoId = await ensureSearchPhotoUploaded(controller.signal);
      searchResponse = await api("POST", "/api/search", { photoId, category, audience, color }, { signal: controller.signal });
    } else {
      throw new Error("Поиск временно недоступен.");
    }
  } catch (failure) {
    if (searchController !== controller) return;
    searchController = null;
    searchBusy = false;
    $("#cancel-search").hidden = true;
    $("#search-status").hidden = true;
    $("#search-photo").disabled = false;
    $("#search-photo").innerHTML = `${icon("search")}<span>Найти похожие вещи</span>`;
    error.textContent = failure.name === "AbortError" ? "Поиск отменён. Можно запустить снова." : failure.message || "Не удалось запустить поиск. Проверь соединение и попробуй снова.";
    error.hidden = false;
    return;
  }
  await Promise.race([ratesReady, wait(3e3)]);
  await wait(Math.max(0, 900 - (Date.now() - startedAt)));
  if (searchController !== controller) return;
  if (controller.signal.aborted) {
    searchController = null;
    searchBusy = false;
    $("#cancel-search").hidden = true;
    $("#search-status").hidden = true;
    $("#search-photo").disabled = false;
    $("#search-photo").innerHTML = `${icon("search")}<span>Найти похожие вещи</span>`;
    error.textContent = "Поиск отменён. Можно запустить снова.";
    error.hidden = false;
    return;
  }
  searchController = null;
  searchBusy = false;
  $("#cancel-search").hidden = true;
  $("#search-status").hidden = true;
  $("#search-photo").disabled = false;
  $("#search-photo").innerHTML = `${icon("search")}<span>Найти похожие вещи</span>`;
  if (!$("#upload-dialog").open) return;
  const { results } = searchResponse;
  lastDecision = searchResponse;
  currentResults = results;
  results.forEach((item) => catalogItems.set(item.id, item));
  searchResponse.capsule?.looks?.forEach((look) => look.parts.forEach((part) => {
    if (part.product) catalogItems.set(part.product.id, part.product);
  }));
  document.dispatchEvent(new CustomEvent("capsule:search", { detail: { count: results.length } }));
  $("#upload-start").hidden = true;
  $("#upload-results").hidden = false;
  $("#upload-results h2").id = "results-title";
  $("#upload-dialog").setAttribute("aria-labelledby", "results-title");
  $("#result-source-image").src = lastSearch.url;
  $("#search-result-heading").textContent = lastSearch.sample ? `Вдохновились: ${products[selectedSample]?.short || "пример"}` : "Похожие вещи по твоему фото";
  const resolvedAudience = searchResponse.audience;
  const resolvedColor = searchResponse.color;
  $("#search-result-description").textContent = resolvedAudience === "men" ? "Ищем мужские и унисекс вещи в каталоге Livostyle. Мужской ассортимент ограничен." : "Ищем похожие вещи в каталоге Livostyle по выбранной категории.";
  const audienceText = resolvedAudience === "men" ? "мужской раздел" : resolvedAudience === "women" ? "женский раздел" : resolvedAudience === "all" ? "все разделы" : "раздел не определён — выбери вручную";
  const colorText = resolvedColor ? COLOR_LABELS[resolvedColor] : color === "any" ? "любой цвет" : "цвет не определён";
  $("#recognition-summary").textContent = `Раздел: ${audienceText}${audience === "auto" && resolvedAudience ? " (по фото)" : ""} · цвет: ${colorText}${color === "auto" && resolvedColor ? " (по фото)" : ""}. Можно исправить в параметрах.`;
  $("#result-count").textContent = `Найдено: ${results.length}`;
  $("#marketplace-query").value = marketplaceQuery(category, resolvedAudience, resolvedColor);
  updateMarketplaceLinks();
  $("#rate-note").textContent = exchange ? `Цены в BYN по курсу НБ РБ на ${exchange.date}${exchange.stale ? " (сохранённый курс)" : ""}. Итоговая сумма может отличаться.` : "Курс НБ РБ недоступен: показываем цены в исходной валюте.";
  renderSearchResults();
  renderCapsule(searchResponse.capsule, resolvedAudience, category);
  $("#upload-dialog").scrollTop = 0;
  $("#new-search").focus({ preventScroll: true });
}
function safeHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}
function realProductCard(product) {
  const image = safeHttps(product.image);
  const link = safeHttps(product.url);
  const title = escapeHTML(product.title || "Вещь");
  const originalPrice = Number.isFinite(product.price) ? currencyPrice(product.price, product.currency || "USD") : "Цена в магазине";
  const byn = bynPrice(product);
  const price = byn !== null ? currencyPrice(byn, "BYN") : originalPrice;
  const original = byn !== null && product.currency !== "BYN" ? `<small>${escapeHTML(originalPrice)} · курс НБ РБ на ${escapeHTML(exchange.date)}${exchange.stale ? " (сохранённый)" : ""}</small>` : "";
  return `<article class="result-card"><a class="result-image" href="${escapeHTML(link)}" target="_blank" rel="noopener noreferrer" aria-label="Открыть в магазине: ${title}"><img src="${escapeHTML(image)}" alt="${title}" loading="lazy"></a><div class="result-info"><h3>${title}</h3><strong>${escapeHTML(price)}</strong>${original}<small>${escapeHTML(product.store || "Магазин")} · ${product.inStock ? "наличие уточняйте в магазине" : "наличие неизвестно"}</small><div class="result-bottom"><a class="text-link" href="${escapeHTML(link)}" target="_blank" rel="noopener noreferrer">В магазин ${icon("arrow")}</a>${favoriteButton(escapeHTML(product.id))}</div></div></article>`;
}
const capsuleSlotLabels = { top: "Верх", trousers: "Брюки или джинсы", shoes: "Обувь", outerwear: "Верхняя одежда", bag: "Сумка" };
function renderCapsule(capsule, audience, category) {
  const target = $("#capsule-looks");
  if (!capsule || capsule.status === "need-audience") {
    target.innerHTML = "<p>Не удалось определить раздел. Выбери его вручную в параметрах, чтобы собрать образы.</p>";
    return;
  }
  if (capsule.status === "unsupported") {
    target.innerHTML = "<p>Для этой категории пока нет схемы сочетаний. Попробуй выбрать, например, худи, брюки или платье.</p>";
    return;
  }
  if (capsule.status === "no-complement") {
    target.innerHTML = "<p>В этом разделе каталога пока недостаточно подходящих товаров для образа. Выбери другой раздел или попробуй поискать вещи на маркетплейсах ниже.</p>";
    return;
  }
  const anchor = escapeHTML(marketplaceTerms[category] || "вещь на фото");
  target.innerHTML = capsule.looks.map((look) => {
    const cards = look.parts.map(({ slot, product }) => {
      const label = escapeHTML(capsuleSlotLabels[slot] || slot);
      if (product) return `<div class="capsule-slot"><span class="capsule-slot-label">${label}</span>${realProductCard(product)}</div>`;
      const query = marketplaceQuery(slot, audience, null);
      const wb = new URL("https://www.wildberries.by/catalog/0/search.aspx");
      wb.searchParams.set("search", query);
      const ozon = new URL("https://www.ozon.by/search/");
      ozon.searchParams.set("text", query);
      return `<div class="capsule-slot capsule-missing"><span class="capsule-slot-label">${label}</span><p>В каталоге нет подходящего товара.</p><a href="${escapeHTML(wb.href)}" target="_blank" rel="noopener noreferrer">Поиск на WB ↗</a> <a href="${escapeHTML(ozon.href)}" target="_blank" rel="noopener noreferrer">На Ozon ↗</a><small>Текстовый поиск, не проверенный товар</small></div>`;
    }).join("");
    return `<article class="capsule-look"><div class="capsule-look-header"><h4>${escapeHTML(look.name)}</h4><span>${look.complete ? "Образ из товаров каталога" : "Неполный образ"}</span></div><p>Основа: ${anchor} на фото. ${look.complete ? "Добавь эти вещи:" : "Не все вещи нашлись в каталоге:"}</p><div class="capsule-grid">${cards}</div></article>`;
  }).join("");
  syncFavorites();
}
function renderSearchResults() {
  const resultProducts = [...currentResults];
  if ($("#result-sort").value === "price") resultProducts.sort((a, b) => (bynPrice(a) ?? Infinity) - (bynPrice(b) ?? Infinity));
  $("#search-results").innerHTML = resultProducts.map(realProductCard).join("") || (!lastDecision?.audience ? "<p>Не удалось уверенно определить раздел по фото. Нажми «Изменить параметры» и выбери его вручную.</p>" : "<p>В каталоге нет товаров для выбранной категории, раздела и цвета. Попробуй поискать на Wildberries или Ozon выше либо изменить параметры.</p>");
  syncFavorites();
}
function closeMobileMenu() {
  $("#mobile-nav").hidden = true;
  $(".menu-toggle").setAttribute("aria-expanded", "false");
  $(".menu-toggle").setAttribute("aria-label", "Открыть меню");
}
function closeHelper() {
  $("#helper-popover").hidden = true;
  $("#helper-toggle").setAttribute("aria-expanded", "false");
}
const phonePrices = $("#phone-panel").innerHTML;
function setPhoneTab(name, focus = false) {
  const tabs = $$("[data-phone-tab]");
  tabs.forEach((tab) => {
    const active = tab.dataset.phoneTab === name;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active && focus) tab.focus();
  });
  const panel = $("#phone-panel");
  panel.setAttribute("aria-labelledby", `tab-${name}`);
  if (name === "prices") {
    panel.innerHTML = phonePrices;
    $$(".store-row", panel).forEach((row) => {
      row.setAttribute("role", "button");
      row.tabIndex = 0;
      row.setAttribute("aria-label", `Сравнить предложения: ${row.children[1].textContent}`);
    });
  }
  if (name === "details") panel.innerHTML = '<div class="phone-details"><dl><div><dt>Материал</dt><dd>Текстиль</dd></div><div><dt>Состав</dt><dd>Полиэстер 92%</dd></div><div><dt>Сезон</dt><dd>Демисезон</dd></div><div><dt>Страна бренда</dt><dd>Беларусь</dd></div></dl></div>';
  if (name === "reviews") panel.innerHTML = '<div class="phone-review"><div class="stars">★★★★★</div><strong>Анна · пример отзыва</strong><p>«Платье очень классное, качественное, сидит идеально!»</p></div>';
}
document.addEventListener("click", (event) => {
  const close = event.target.closest("[data-close]");
  if (close) {
    closeDialog(close.closest("dialog"));
    return;
  }
  const storeRow = event.target.closest(".store-row");
  if (storeRow) {
    openProduct("dress");
    return;
  }
  const audience = event.target.closest("[data-audience]");
  if (audience) {
    setAudience(audience.dataset.audience);
    return;
  }
  const filter = event.target.closest("[data-filter]");
  if (filter) {
    setFilter(filter.dataset.filter);
    return;
  }
  const sample = event.target.closest("[data-sample]");
  if (sample) {
    chooseSample(sample.dataset.sample);
    return;
  }
  const social = event.target.closest("[data-social]");
  if (social) {
    showToast(`Вход через ${social.dataset.social} пока не подключён. Войди или зарегистрируйся по почте.`);
    return;
  }
  const tab = event.target.closest("[data-phone-tab]");
  if (tab) {
    setPhoneTab(tab.dataset.phoneTab);
    return;
  }
  const target = event.target.closest("[data-action]");
  if (!target) return;
  const { action, id } = target.dataset;
  if (action === "favorite") {
    const wasSaved = saved.has(id);
    toggleFavorite(id);
    if (!wasSaved && saved.has(id)) burstHearts(target);
    const label = $('#product-content [data-action="favorite"] span');
    if (label && looks[id]) label.textContent = saved.has(id) ? "Образ сохранён" : "Сохранить капсулу";
    const compareLabel = $('#compare-content .compare-actions [data-action="favorite"] span');
    if (compareLabel) compareLabel.textContent = saved.has(id) ? "В капсуле" : "Сохранить вещь";
  }
  if (action === "register") openAuth("register");
  if (action === "login") openAuth(user ? "register" : "login");
  if (action === "compare") openCompare(id);
  if (action === "mood") openMood(id);
  if (action === "brand-info") openInfo("brands");
  if (action === "sponsor") openSponsor(id);
  if (action === "info") openInfo(id);
  if (action === "contact") openInfo("contact");
  if (action === "offer") {
    const offer = compareProducts[id]?.offers.find((o) => o[0] === target.dataset.store);
    if (offer) {
      selectedOffer = { product: products[id].name, store: offer[0], price: offer[3] };
      openInfo("offer");
    }
  }
  if (action === "product") openProduct(id);
  if (action === "look") openLook(id);
  if (action === "upload") openUpload();
  if (action === "sample-upload") {
    openUpload();
    chooseSample("sweater");
  }
  if (action === "similar") {
    openUpload();
    if (products[id] && ["dress", "blouse", "sweater"].includes(id)) chooseSample(id);
  }
  if (action === "saved") {
    $$("dialog[open]").forEach(closeDialog);
    setFilter("saved", true);
  }
  if (action === "scroll-capsules") $("#capsules").scrollIntoView({ behavior: "smooth" });
  if (["privacy", "about", "account"].includes(action)) openInfo(action);
  if (action === "logout") logout();
  if (action === "clear-data") openDeleteAccount();
});
$$("dialog").forEach((dialog) => {
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeDialog(dialog);
  });
  dialog.addEventListener("close", () => {
    if (dialog.id === "upload-dialog") {
      clearTimeout(searchTimer);
      searchController?.abort();
      searchController = null;
      searchBusy = false;
      if (selectedPhoto?.url && !selectedPhoto.sample) URL.revokeObjectURL(selectedPhoto.url);
    }
    if (dialog.id === "auth-dialog") {
      if (infoReturn !== "auth-dialog") $("#auth-password").value = "";
      dialog.setAttribute("aria-labelledby", "auth-title");
    }
    queueMicrotask(() => {
      if (!$("dialog[open]")) {
        document.body.classList.remove("modal-open");
        resetToast();
        if (dialog.id === "info-dialog" && infoReturn) {
          const next = infoReturn;
          infoReturn = null;
          openDialog(next);
        }
      }
    });
  });
});
$('#consent-label [data-action="privacy"]').addEventListener("click", (event) => event.preventDefault());
$("#auth-form").addEventListener("submit", submitAuth);
$("#auth-forgot").addEventListener("click", requestPasswordReset);
$("#reset-form").addEventListener("submit", submitNewPassword);
$("#auth-switch").addEventListener("click", () => {
  setAuthMode(authMode === "register" ? "login" : "register");
  $("#auth-email").focus();
});
$(".password-toggle").addEventListener("click", (event) => {
  const button = event.currentTarget;
  const show = $("#auth-password").type === "password";
  $("#auth-password").type = show ? "text" : "password";
  button.setAttribute("aria-pressed", String(show));
  button.setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
});
$(".menu-toggle").addEventListener("click", () => {
  const open = $("#mobile-nav").hidden;
  $("#mobile-nav").hidden = !open;
  $(".menu-toggle").setAttribute("aria-expanded", String(open));
  $(".menu-toggle").setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
});
$$("#mobile-nav a").forEach((link) => link.addEventListener("click", closeMobileMenu));
$("#helper-toggle").addEventListener("click", () => {
  document.dispatchEvent(new CustomEvent("capsule:open-support"));
});
$(".helper-close").addEventListener("click", closeHelper);
document.addEventListener("click", (event) => {
  if (!event.target.closest("#helper-toggle, #helper-popover")) closeHelper();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeMobileMenu();
    closeHelper();
  }
  if ((event.key === "Enter" || event.key === " ") && event.target.closest(".store-row")) {
    event.preventDefault();
    openProduct("dress");
  }
});
$("#choose-photo").addEventListener("click", () => $("#photo-input").click());
$("#photo-input").addEventListener("change", (event) => acceptPhoto(event.target.files[0]));
$("#remove-photo").addEventListener("click", clearUpload);
$("#search-photo").addEventListener("click", startSearch);
$("#cancel-search").addEventListener("click", () => searchController?.abort());
$("#new-search").addEventListener("click", () => {
  resetUpload();
  $("#choose-photo").focus();
});
$("#result-sort").addEventListener("change", renderSearchResults);
$("#refine-search").addEventListener("click", () => {
  $("#upload-results").hidden = true;
  $("#upload-start").hidden = false;
  $("#upload-dialog").setAttribute("aria-labelledby", "upload-title");
  $("#search-category").focus();
});
$("#marketplace-query").addEventListener("input", updateMarketplaceLinks);
const dropZone = $("#drop-zone");
["dragenter", "dragover"].forEach((type) => dropZone.addEventListener(type, (event) => {
  event.preventDefault();
  if (!searchBusy) dropZone.classList.add("drag-over");
}));
["dragleave", "drop"].forEach((type) => dropZone.addEventListener(type, (event) => {
  event.preventDefault();
  dropZone.classList.remove("drag-over");
}));
dropZone.addEventListener("drop", (event) => {
  if (!searchBusy) acceptPhoto(event.dataTransfer.files[0]);
});
window.addEventListener("dragover", (event) => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
});
window.addEventListener("drop", (event) => {
  if (event.dataTransfer?.types.includes("Files")) event.preventDefault();
});
$(".phone-tabs")?.addEventListener("keydown", (event) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
  event.preventDefault();
  const tabs = $$("[data-phone-tab]");
  const index = tabs.indexOf(document.activeElement);
  const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
  setPhoneTab(tabs[next].dataset.phoneTab, true);
});
$$(".store-row").forEach((row) => {
  row.setAttribute("role", "button");
  row.tabIndex = 0;
  row.setAttribute("aria-label", `Сравнить предложения: ${row.children[1].textContent}`);
});
if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver((entries) => entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  }), { threshold: 0.08 });
  $$(".reveal").forEach((el) => {
    el.classList.add("reveal-ready");
    observer.observe(el);
  });
}
window.addEventListener("pagehide", () => {
  if (selectedPhoto?.url && !selectedPhoto.sample) URL.revokeObjectURL(selectedPhoto.url);
});
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
function burstHearts(origin) {
  if (reduceMotion || !origin) return;
  const rect = origin.getBoundingClientRect();
  const host = document.createElement("div");
  host.className = "heart-burst";
  host.style.left = `${rect.left + rect.width / 2}px`;
  host.style.top = `${rect.top + rect.height / 2}px`;
  for (let i = 0; i < 6; i++) {
    const heart = document.createElement("span");
    heart.textContent = "♥";
    const angle = Math.PI * 2 * i / 6 + Math.random() * 0.6;
    const dist = 26 + Math.random() * 26;
    heart.style.setProperty("--dx", `${Math.cos(angle) * dist}px`);
    heart.style.setProperty("--dy", `${Math.sin(angle) * dist - 18}px`);
    heart.style.setProperty("--rot", `${(Math.random() - 0.5) * 70}deg`);
    heart.style.animationDelay = `${i * 22}ms`;
    host.append(heart);
  }
  ($("dialog[open]") || document.body).append(host);
  if ($("dialog[open]")) {
    host.style.position = "fixed";
  }
  setTimeout(() => host.remove(), 1100);
}
const progressBar = document.createElement("div");
progressBar.className = "scroll-progress";
progressBar.setAttribute("aria-hidden", "true");
document.body.prepend(progressBar);
const siteHeader = $(".site-header");
const heroNewsprint = $(".hero-newsprint");
let scrollTicking = false;
function updateScrollFx() {
  scrollTicking = false;
  const max = document.documentElement.scrollHeight - innerHeight;
  progressBar.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  siteHeader.classList.toggle("scrolled", scrollY > 12);
  if (!reduceMotion && heroNewsprint && scrollY < innerHeight) heroNewsprint.style.transform = `translateY(${Math.min(50, scrollY * 0.1)}px)`;
}
addEventListener("scroll", () => {
  if (!scrollTicking) {
    scrollTicking = true;
    requestAnimationFrame(updateScrollFx);
  }
}, { passive: true });
updateScrollFx();
const ticker = $(".hero-editorial .hero-bottom");
const tickerContainer = ticker?.firstElementChild;
if (tickerContainer) {
  const group = document.createElement("div");
  group.className = "ticker-group";
  while (tickerContainer.firstChild) group.append(tickerContainer.firstChild);
  const clone = group.cloneNode(true);
  clone.setAttribute("aria-hidden", "true");
  tickerContainer.append(group, clone);
  ticker.classList.add("is-marquee");
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "ticker-toggle";
  toggle.setAttribute("aria-label", "Остановить бегущую строку");
  toggle.textContent = "❚❚";
  toggle.addEventListener("click", () => {
    const paused = ticker.classList.toggle("is-paused");
    toggle.textContent = paused ? "▶" : "❚❚";
    toggle.setAttribute("aria-label", paused ? "Запустить бегущую строку" : "Остановить бегущую строку");
  });
  ticker.append(toggle);
}
if (!reduceMotion) {
  const heroArt = $(".editorial-art");
  const heroPhone = $(".editorial-phone");
  if (heroArt && heroPhone && matchMedia("(pointer: fine)").matches) {
    heroArt.addEventListener("pointermove", (event) => {
      const rect = heroPhone.getBoundingClientRect();
      const dx = (event.clientX - (rect.left + rect.width / 2)) / rect.width;
      const dy = (event.clientY - (rect.top + rect.height / 2)) / rect.height;
      heroPhone.style.setProperty("--tilt-x", `${(-dy * 4).toFixed(2)}deg`);
      heroPhone.style.setProperty("--tilt-y", `${(dx * 5).toFixed(2)}deg`);
    });
    heroArt.addEventListener("pointerleave", () => {
      heroPhone.style.setProperty("--tilt-x", "0deg");
      heroPhone.style.setProperty("--tilt-y", "0deg");
    });
  }
  $$(".how-grid, .about-benefits, .brand-wall").forEach((el) => {
    el.classList.add("reveal-stagger");
    [...el.children].forEach((child, i) => {
      child.style.transitionDelay = `${Math.min(i, 7) * 70}ms`;
    });
    if ("IntersectionObserver" in window) {
      const obs = new IntersectionObserver((entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          obs.unobserve(entry.target);
        }
      }), { threshold: 0.15 });
      obs.observe(el);
    } else el.classList.add("is-visible");
  });
}
renderGallery();
updateAccount();
syncFavorites();
loadSession();
(() => {
  const popover = document.getElementById("helper-popover");
  if (!popover || document.querySelector(".support-panel")) return;
  const history2 = [];
  const panel = document.createElement("section");
  panel.className = "support-panel";
  panel.hidden = true;
  panel.setAttribute("aria-label", "Помощник CAPSULE");
  panel.innerHTML = `
    <header class="support-head"><span>Помощник CAPSULE</span><button type="button" class="support-close" aria-label="Закрыть помощника">×</button></header>
    <div class="support-log" role="log" aria-live="polite"></div>
    <form class="support-form">
      <input type="text" class="support-input" maxlength="1000" placeholder="Напиши вопрос" aria-label="Вопрос" autocomplete="off">
      <button type="submit" class="support-send">Отправить</button>
    </form>`;
  const log = panel.querySelector(".support-log");
  const form = panel.querySelector(".support-form");
  const input = panel.querySelector(".support-input");
  const sendBtn = panel.querySelector(".support-send");
  const addMessage = (role, text) => {
    const el = document.createElement("div");
    el.className = `support-msg support-${role}`;
    el.textContent = text;
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  };
  const openPanel = () => {
    const helperToggle = document.getElementById("helper-toggle");
    popover.hidden = true;
    if (helperToggle) helperToggle.setAttribute("aria-expanded", "false");
    panel.hidden = false;
    input.focus();
  };
  document.addEventListener("capsule:open-support", openPanel);
  panel.querySelector(".support-close").addEventListener("click", () => {
    panel.hidden = true;
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    input.value = "";
    history2.push({ role: "user", content: text });
    addMessage("user", text);
    sendBtn.disabled = true;
    try {
      const res = await fetch("/api/support/chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: history2.slice(-10) })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.answer) {
        history2.push({ role: "assistant", content: data.answer });
        addMessage("assistant", data.answer);
      } else {
        history2.pop();
        addMessage("assistant", data.error || "Не удалось отправить вопрос. Попробуйте позже.");
      }
    } catch {
      history2.pop();
      addMessage("assistant", "Нет связи с сервером. Попробуйте позже.");
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  });
  addMessage("assistant", "Привет! Задай вопрос о CAPSULE: как работает подбор, сохранение вещей, аккаунт или данные.");
  document.body.append(panel);
})();
