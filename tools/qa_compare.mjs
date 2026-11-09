import { chromium } from 'playwright';
import fs from 'node:fs';
const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
const errors = []; p.on('pageerror', e => errors.push(e.message));
await p.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelectorAll('.reveal,.reveal-stagger').forEach(e => e.classList.add('is-visible')); });
await p.waitForTimeout(1600);
const shots = [
  ['hero', '.hero-editorial'], ['comparison', '#features'], ['how', '#how'],
  ['capsules', '#capsules'], ['inspiration', '#inspiration'], ['brands', '#brands'],
  ['about', '#about'], ['footer', '.footer-editorial']
];
fs.mkdirSync('tools/screenshots/compare', { recursive: true });
for (const [name, sel] of shots) {
  await p.locator(sel).scrollIntoViewIfNeeded();
  await p.waitForTimeout(450);
  await p.locator(sel).screenshot({ path: `tools/screenshots/compare/${name}.png` });
}
// animation sanity: marquee present, progress bar, loader gif in search
const anim = await p.evaluate(() => ({
  marquee: !!document.querySelector('.hero-bottom.is-marquee'),
  progress: !!document.querySelector('.scroll-progress'),
  stagger: document.querySelectorAll('.reveal-stagger').length,
  bobbing: getComputedStyle(document.querySelector('.small-polaroid')).animationName
}));
await p.locator('.hero-buttons [data-action="upload"]').click();
await p.locator('[data-sample="sweater"]').click();
await p.locator('#search-photo').click();
await p.waitForTimeout(250);
const loaderVisible = await p.locator('#search-photo .loader-gif').isVisible();
await p.locator('#search-photo .loader-gif').screenshot({ path: 'tools/screenshots/compare/loader-button.png' }).catch(()=>{});
await p.screenshot({ path: 'tools/screenshots/compare/search-loading.png' });
await p.locator('#upload-results').waitFor({ state: 'visible' });
await p.keyboard.press('Escape');
// axe
await p.addScriptTag({ path: 'node_modules/axe-core/axe.min.js' });
const axeRes = await p.evaluate(async () => await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21aa'] } }));
console.log(JSON.stringify({ errors, anim, loaderVisible, axeViolations: axeRes.violations.map(v=>({id:v.id,nodes:v.nodes.length})) }, null, 2));
await b.close();
