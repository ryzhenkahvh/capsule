import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const sizes = [[1440,950],[1280,720],[1024,768],[768,1024],[390,844],[360,640],[320,568]];
const out = [];
for (const [width,height] of sizes) {
  const p = await b.newPage({ viewport: { width, height } });
  await p.goto('http://localhost:3000', { waitUntil: 'networkidle' });
  await p.locator('#account-button').click();
  await p.locator('#auth-switch').click();
  await p.waitForTimeout(450);
  const r = await p.evaluate(() => {
    const d = document.querySelector('.auth-modal');
    const card = document.querySelector('.auth-card').getBoundingClientRect();
    const mascot = document.querySelector('.auth-mascot').getBoundingClientRect();
    const submit = document.querySelector('.auth-submit').getBoundingClientRect();
    return {
      overflow: document.documentElement.scrollWidth > innerWidth,
      dialogScroll: d.scrollHeight > d.clientHeight + 2,
      cardInViewport: card.top >= -1 && card.bottom <= innerHeight + 1,
      submitInViewport: submit.top >= 0 && submit.bottom <= innerHeight,
      mascotTop: Math.round(mascot.top), cardTop: Math.round(card.top), cardBottom: Math.round(card.bottom), mascotBottom: Math.round(mascot.bottom)
    };
  });
  out.push({ width, height, ...r });
  if (width === 1280 || width === 360) await p.screenshot({ path: `tools/screenshots/compare/auth-vest-final-${width}x${height}.png` });
  await p.close();
}
// Success state sanity.
const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
await p.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await p.locator('#account-button').click();
await p.locator('#auth-switch').click();
await p.locator('#auth-email').fill('vest@example.com');
await p.locator('#auth-password').fill('demo-password');
await p.locator('#auth-consent').check();
await p.locator('.auth-submit').click();
await p.waitForTimeout(400);
out.push({ successVisible: await p.locator('#auth-success').isVisible(), successClass: await p.locator('#auth-dialog').getAttribute('class') });
await p.screenshot({ path: 'tools/screenshots/compare/auth-vest-success.png' });
await b.close();
console.log(JSON.stringify(out, null, 2));
