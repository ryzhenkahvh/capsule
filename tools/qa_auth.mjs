import { chromium } from 'playwright';
const b = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
const tag = process.argv[2] || 'auth-current';
await p.goto('http://localhost:3000', { waitUntil: 'networkidle' });
await p.locator('#account-button').click();
await p.locator('#auth-switch').click(); // register mode
await p.waitForTimeout(600);
await p.screenshot({ path: `tools/screenshots/compare/${tag}-desktop.png` });
await p.setViewportSize({ width: 390, height: 844 });
await p.waitForTimeout(400);
await p.screenshot({ path: `tools/screenshots/compare/${tag}-mobile.png` });
await b.close();
