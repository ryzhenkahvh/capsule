import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const base = process.env.BASE_URL || 'http://localhost:3001';
const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [], external = [];
page.on('pageerror', e => errors.push(e.message));
page.on('request', r => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) external.push(r.url()); });
const results = [];
for (const path of ['/privacy.html', '/terms.html']) {
  const res = await page.goto(base + path, { waitUntil: 'networkidle' });
  assert.equal(res.status(), 200);
  const info = await page.evaluate(() => ({
    title: document.title,
    h1: document.querySelector('h1')?.innerText,
    sections: document.querySelectorAll('main section').length,
    placeholders: document.querySelectorAll('.fill').length,
    back: !!document.querySelector('a[href="./index.html"]'),
    demoNotice: document.querySelector('.notice')?.innerText.includes('демонстрационным'),
  }));
  await page.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
  const axe = await page.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa'] } })).violations.map(v => v.id));
  results.push({ path, ...info, axe });
  await page.screenshot({ path: `tools/screenshots/compare/legal-${path.includes('privacy') ? 'privacy' : 'terms'}.png`, fullPage: false });
}
// Modal links from the main site.
await page.goto(base, { waitUntil: 'networkidle' });
await page.locator('#account-button').click();
if (!(await page.locator('#consent-label').isVisible())) await page.locator('#auth-switch').click();
await page.locator('#consent-label [data-action="privacy"]').click();
assert.equal(await page.locator('#info-dialog').isVisible(), true);
const privacyHref = await page.locator('#info-content a[href="/privacy.html"]').getAttribute('href');
assert.equal(privacyHref, '/privacy.html');
await page.locator('#info-dialog [data-close]').click();
await page.locator('#auth-dialog .modal-close').click();
await page.locator('.footer-bottom [data-id="terms"]').click();
const termsHref = await page.locator('#info-content a[href="/terms.html"]').getAttribute('href');
assert.equal(termsHref, '/terms.html');
assert.deepEqual(errors, []);
assert.deepEqual(external, []);
console.log(JSON.stringify({ results, modalLinks: { privacyHref, termsHref }, errors, external }, null, 2));
await browser.close();
