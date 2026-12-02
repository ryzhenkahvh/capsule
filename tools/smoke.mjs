// Browser smoke test against the built Node.js app (BASE_URL, default localhost:8080).
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const base = process.env.BASE_URL || 'http://localhost:8080';
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const errors = [];
const videoRequests = [];
page.on('request', request => { if (/\.(?:mp4|webm)(?:[?#]|$)/i.test(request.url())) videoRequests.push(request.url()); });
page.on('pageerror', error => errors.push(error.message));
const email = `smoke-${Date.now()}@example.com`;
const password = 'smoke-pass-123';
try {
  let response = await page.request.post(`${base}/api/auth/register`, { data: { email, password, consent: true } });
  assert.equal(response.status(), 201);
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => !document.querySelector('#account-button').innerText.includes('Войти'));
  assert.equal(await page.locator('video, .intro-overlay').count(), 0);
  assert.deepEqual(videoRequests, []);
  await page.locator('.hero-buttons [data-action="upload"]').click();
  await page.locator('#photo-input').setInputFiles({ name: 'sweater.webp', mimeType: 'image/webp', buffer: fs.readFileSync(new URL('../assets/sweater.webp', import.meta.url)) });
  await page.locator('#upload-preview').waitFor({ state: 'visible' });
  const capabilities = await (await page.request.get(`${base}/api/search-capabilities`)).json();
  if (capabilities.mode === 'browser') {
    await page.locator('.fit-details summary').click();
    await page.locator('[data-in="h"]').fill('180');
    await page.locator('#tryon-render').click();
    await page.waitForFunction(() => document.querySelector('#tryon-note')?.textContent.includes('Параметры сохранены'));
    const savedProfile = await (await page.request.get(`${base}/api/fit/profile`)).json();
    assert.equal(savedProfile.profile.height, 180);
    await page.locator('.fit-details summary').click();
  }
  await page.locator('#search-category').selectOption('sweater');
  await page.locator('#search-audience').selectOption('women');
  await page.locator('#search-color').selectOption('any');
  await page.locator('#search-photo').click();
  await page.locator('#upload-results').waitFor({ state: 'visible', timeout: 180000 });
  assert.ok(await page.locator('#search-results .result-card').count() > 1);
  assert.equal(await page.locator('#capsule-looks .capsule-look').count(),2);
  assert.ok(await page.locator('#capsule-looks .result-card').count() >= 3);
  assert.match(await page.locator('#capsule-looks').innerText(), /Основа:.*на фото/);
  assert.match(await page.locator('#search-result-description').innerText(), /Livostyle/);
  const rateResponse = await page.request.get(`${base}/api/exchange-rates`);
  const rateData = await rateResponse.json();
  if (rateData.rates?.rates?.USD) {
    const priceText = await page.locator('#search-results .result-info strong').first().innerText();
    assert.match(priceText, /BYN|Br/);
    assert.doesNotMatch(priceText, /≈|\d[,.]\d/); // BYN is rounded to a whole ruble
    assert.match(await page.locator('#search-results .result-info small').first().innerText(), /USD|\$/);
    assert.match(await page.locator('#rate-note').innerText(), /НБ РБ/);
  }
  await page.locator('#marketplace-query').fill('чёрное платье');
  const wbUrl = new URL(await page.locator('#marketplace-wb').getAttribute('href'));
  const ozonUrl = new URL(await page.locator('#marketplace-ozon').getAttribute('href'));
  assert.equal(wbUrl.host, 'www.wildberries.by');
  assert.equal(wbUrl.searchParams.get('search'), 'чёрное платье');
  assert.equal(ozonUrl.host, 'www.ozon.by');
  assert.equal(ozonUrl.searchParams.get('text'), 'чёрное платье');
  assert.match(await page.locator('#search-results .result-image').first().getAttribute('href'), /^https:\/\//);
  const firstTitle = await page.locator('#search-results h3').first().innerText();
  await page.locator('#refine-search').click();
  await page.locator('#search-category').selectOption('hoodie');
  await page.locator('#search-audience').selectOption('men');
  await page.locator('#search-color').selectOption('any');
  await page.locator('#search-photo').click();
  await page.locator('#upload-results').waitFor({ state: 'visible', timeout: 120000 });
  assert.equal(await page.locator('#marketplace-query').inputValue(), 'худи для мужчин');
  assert.equal(await page.locator('#search-results .result-card').count(), 0);
  assert.match(await page.locator('#search-results').innerText(), /нет товаров/);
  assert.equal(await page.locator('#capsule-looks .capsule-look').count(),2);
  assert.match(await page.locator('#capsule-looks').innerText(), /Неполный образ/);
  assert.ok(await page.locator('#capsule-looks .capsule-missing').count() > 0);
  assert.match(await page.locator('#capsule-looks .result-card h3').first().innerText(), /men|unisex/i);
  const missingLink = new URL(await page.locator('#capsule-looks .capsule-missing a').first().getAttribute('href'));
  assert.equal(missingLink.host, 'www.wildberries.by');
  assert.match(missingLink.searchParams.get('search'), /для мужчин/);
  await page.locator('#new-search').click();
  await page.locator('[data-sample="dress"]').first().click();
  await page.locator('#search-color').selectOption('any');
  await page.locator('#search-photo').click();
  await page.locator('#upload-results').waitFor({ state: 'visible', timeout: 120000 });
  assert.ok(await page.locator('#search-results .result-card').count() > 1);
  assert.notEqual(await page.locator('#search-results h3').first().innerText(), firstTitle);
  await page.locator('#result-sort').selectOption('price');
  const favorite = page.locator('#search-results [data-action="favorite"]').first();
  const id = await favorite.getAttribute('data-id');
  await favorite.click();
  await page.waitForFunction(id => document.querySelector(`[data-action="favorite"][data-id="${id}"]`)?.getAttribute('aria-pressed') === 'true', id);
  await page.waitForTimeout(500);
  response = await page.request.get(`${base}/api/saved`);
  assert.ok((await response.json()).ids.includes(id));
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => document.querySelector('.saved-count')?.textContent === '1');
  if (capabilities.mode === 'browser') {
    await page.locator('.hero-buttons [data-action="upload"]').click();
    await page.locator('.fit-details summary').click();
    await page.waitForFunction(() => document.querySelector('[data-in="h"]')?.value === '180');
    await page.keyboard.press('Escape');
  }
  await page.locator('.saved-header').click();
  assert.equal(await page.locator(`#gallery [data-action="favorite"][data-id="${id}"]`).count(), 1);
  assert.equal(errors.length, 0, errors.join('\n'));
  response = await page.request.delete(`${base}/api/me`, { data: { password } });
  assert.equal(response.status(), 200);
  console.log('PASS: real search, result links, sorting, save and restore in browser');
} finally { await browser.close(); }
