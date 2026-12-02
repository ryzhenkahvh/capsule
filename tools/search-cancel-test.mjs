import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const base=process.env.BASE_URL || 'http://localhost:8082';
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
const page=await browser.newPage(); const errors=[]; page.on('pageerror',error=>errors.push(error.message));
try {
 await page.goto(base,{waitUntil:'domcontentloaded'});
 await page.locator('.hero-buttons [data-action="upload"]').click();
 await page.locator('[data-sample="dress"]').first().click();
 let release; const blocked=new Promise(resolve=>release=resolve);
 await page.route('**/api/search-capabilities',async route=>{await blocked; await route.continue().catch(()=>{});});
 await page.locator('#search-photo').click();
 await page.locator('#cancel-search').waitFor({state:'visible'});
 await page.locator('#cancel-search').click();
 await page.waitForFunction(()=>document.querySelector('#upload-error')?.textContent.includes('отменён'));
 assert.equal(await page.locator('#search-photo').isEnabled(),true);
 assert.equal(await page.locator('#cancel-search').isHidden(),true);
 release(); await page.unroute('**/api/search-capabilities');
 // Start a real worker then cancel. Closing/reopening should also invalidate an old job.
 await page.locator('#search-photo').click();
 await page.waitForFunction(()=>document.querySelector('#search-status')?.textContent.includes('модел'),null,{timeout:30000});
 await page.locator('#cancel-search').click();
 await page.waitForFunction(()=>document.querySelector('#upload-error')?.textContent.includes('отменён'));
 assert.equal(await page.locator('#search-photo').isEnabled(),true);
 await page.locator('#search-photo').click();
 await page.locator('#cancel-search').waitFor({state:'visible'});
 await page.locator('#upload-dialog [data-close]').first().click();
 await page.locator('.hero-buttons [data-action="upload"]').click();
 await page.locator('[data-sample="dress"]').first().click();
 assert.equal(await page.locator('#search-photo').isEnabled(),true);
 assert.equal(await page.locator('#cancel-search').isHidden(),true);
 assert.deepEqual(errors,[]);
 console.log('PASS: cancel stalled API request and worker; close/reopen resets search');
} finally { await browser.close(); }
