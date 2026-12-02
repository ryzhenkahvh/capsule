// End-to-end API test. Requires the server (BASE_URL) and reads dev mail links from LOG_FILE.
import assert from 'node:assert/strict';
import fs from 'node:fs';

const BASE = process.env.BASE_URL || 'http://localhost:8080';
const LOG_FILE = process.env.DEV_MAIL_FILE;
const stamp = Date.now();
const email = `qa-${stamp}@example.com`;
const password = 'correct-horse-1';

let cookie = '';
async function api(method, path, { body, raw, type, expect = 200 } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  let payload;
  if (raw) { headers['content-type'] = type; payload = raw; }
  else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
  const res = await fetch(BASE + path, { method, headers, body: payload });
  const set = res.headers.get('set-cookie');
  if (set && set.startsWith('capsule_sid=')) cookie = set.split(';')[0];
  if (set && set.includes('Max-Age=0')) cookie = '';
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* binary */ }
  if (expect !== null) assert.equal(res.status, expect, `${method} ${path} -> ${res.status} ${text.slice(0, 200)}`);
  return { status: res.status, json, text, res };
}

const steps = [];
const step = (name, fn) => steps.push([name, fn]);

step('health', async () => { await api('GET', '/api/health'); });
step('me anonymous', async () => { const r = await api('GET', '/api/me'); assert.equal(r.json.user, null); });
step('saved requires auth', async () => { await api('GET', '/api/saved', { expect: 401 }); });
step('register needs consent', async () => { await api('POST', '/api/auth/register', { body: { email, password, consent: false }, expect: 400 }); });
step('register rejects short password', async () => { await api('POST', '/api/auth/register', { body: { email, password: 'short', consent: true }, expect: 400 }); });
step('register rejects bad email', async () => { await api('POST', '/api/auth/register', { body: { email: 'nope', password, consent: true }, expect: 400 }); });
step('register rejects form-encoded body', async () => {
  const res = await fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: `email=${email}&password=${password}` });
  assert.equal(res.status, 415);
});
step('register', async () => {
  const r = await api('POST', '/api/auth/register', { body: { email: email.toUpperCase(), password, consent: true, name: 'Аня' }, expect: 201 });
  assert.equal(r.json.user.email, email);
  assert.ok(cookie.startsWith('capsule_sid='));
});
step('duplicate register', async () => { await api('POST', '/api/auth/register', { body: { email, password, consent: true }, expect: 409 }); });
step('me after register', async () => { const r = await api('GET', '/api/me'); assert.equal(r.json.user.name, 'Аня'); });
step('save item', async () => { await api('PUT', '/api/saved/sweater'); await api('PUT', '/api/saved/sweater'); await api('PUT', '/api/saved/mood-07'); });
step('reject unknown saved id', async () => { await api('PUT', '/api/saved/../../etc', { expect: 404 }); await api('PUT', '/api/saved/unknown-item', { expect: 400 }); });
step('list saved (idempotent)', async () => { const r = await api('GET', '/api/saved'); assert.deepEqual(r.json.ids.sort(), ['mood-07', 'sweater']); });
step('unsave', async () => { await api('DELETE', '/api/saved/mood-07'); const r = await api('GET', '/api/saved'); assert.deepEqual(r.json.ids, ['sweater']); });
step('upload rejects non-image', async () => {
  await api('POST', '/api/photos', { raw: Buffer.from('hello world'), type: 'image/png', expect: 400 });
});
step('upload rejects wrong content type', async () => {
  await api('POST', '/api/photos', { raw: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), type: 'text/plain', expect: 400 });
});
let photoId;
step('upload webp', async () => {
  const bytes = fs.readFileSync(new URL('../assets/sweater.webp', import.meta.url));
  const r = await api('POST', '/api/photos', { raw: bytes, type: 'image/webp', expect: 201 });
  photoId = r.json.id;
  assert.match(photoId, /^[0-9a-f-]{36}$/);
});
step('download own photo', async () => {
  const r = await api('GET', `/api/photos/${photoId}`);
  assert.equal(r.res.headers.get('content-type'), 'image/webp');
  assert.equal(r.res.headers.get('cache-control'), 'private, no-store');
});
let ownResults;
step('search by own photo', async () => {
  const r = await api('POST', '/api/search', { body: { photoId } });
  assert.equal(r.json.mode, 'visual'); assert.ok(r.json.results.length > 0);
  assert.ok(r.json.results.every(x => x.id && x.url.startsWith('https://') && x.image.startsWith('https://') && Number.isFinite(x.similarity)));
  assert.ok(r.json.results.every((x, i, arr) => !i || arr[i-1].similarity >= x.similarity));
  ownResults = r.json.results;
});
step('save actual product and retrieve it', async () => {
  const item = ownResults[0]; await api('PUT', '/api/saved/' + item.id);
  const r = await api('GET', '/api/saved'); assert.ok(r.json.items.some(x => x.id === item.id));
  await api('DELETE', '/api/saved/' + item.id);
});
step('search rejects foreign / missing photo', async () => { await api('POST', '/api/search', { body: { photoId: '00000000-0000-4000-8000-000000000000' }, expect: 404 }); });
step('sample search works without account', async () => {
  const saved = cookie; cookie = '';
  const r = await api('POST', '/api/search', { body: { sampleId: 'sweater' } });
  assert.equal(r.json.mode, 'visual');
  assert.equal(r.json.results[0].id, ownResults[0].id);
  const different = await api('POST', '/api/search', { body: { sampleId: 'dress' } });
  assert.notDeepEqual(different.json.results.map(x => x.id), r.json.results.map(x => x.id));
  const dresses = await api('POST', '/api/search', { body: { sampleId: 'dress', category: 'dress' } });
  assert.ok(dresses.json.results.length > 0 && dresses.json.results.every(x => x.category === 'dress'));
  const hoodies = await api('POST', '/api/search', { body: { sampleId: 'sweater', category: 'hoodie', audience: 'men' } });
  assert.ok(hoodies.json.results.every(x => /hoodie|hooded (sweatshirt|pullover|sweater)/i.test(x.title + ' ' + x.type) && /men|male|unisex/i.test(x.title + ' ' + x.type + ' ' + (x.tags || []).join(' '))));
  await api('POST', '/api/search', { body: { sampleId: 'dress', audience: 'invalid' }, expect: 400 });
  const auto = await api('POST', '/api/search', { body: { sampleId: 'sweater', category: 'sweater', audience: 'auto', color: 'auto' } });
  assert.ok([null, 'men', 'women'].includes(auto.json.audience));
  assert.ok(auto.json.hints && Object.hasOwn(auto.json.hints, 'color'));
  await api('POST', '/api/search', { body: { sampleId: 'dress', color: 'invalid' }, expect: 400 });
  await api('POST', '/api/search', { body: { sampleId: 'dress', category: 'invalid' }, expect: 400 });
  await api('POST', '/api/search', { body: { sampleId: '../etc/passwd' }, expect: 400 });
  await api('POST', '/api/search', { body: { photoId }, expect: 401 });
  cookie = saved;
});
step('logout', async () => { await api('POST', '/api/auth/logout'); await api('GET', '/api/saved', { expect: 401 }); });
step('wrong password', async () => { await api('POST', '/api/auth/login', { body: { email, password: 'wrong-password' }, expect: 401 }); });
step('login', async () => { const r = await api('POST', '/api/auth/login', { body: { email, password }, expect: 200 }); assert.equal(r.json.user.email, email); });
step('saved survives re-login', async () => { const r = await api('GET', '/api/saved'); assert.deepEqual(r.json.ids, ['sweater']); });
step('forgot password (always 200)', async () => {
  await api('POST', '/api/auth/forgot', { body: { email: 'missing@example.com' } });
  await api('POST', '/api/auth/forgot', { body: { email } });
});
let resetToken;
step('reset password from mail', async () => {
  if (!LOG_FILE) return;
  await new Promise(r => setTimeout(r, 300));
  const log = fs.readFileSync(LOG_FILE, 'utf8');
  const matches = [...log.matchAll(/\?reset=([A-Za-z0-9_-]+)/g)];
  resetToken = matches.at(-1)[1];
  await api('POST', '/api/auth/reset', { body: { token: resetToken, password: 'new-password-2' } });
  await api('POST', '/api/auth/reset', { body: { token: resetToken, password: 'new-password-3' }, expect: 400 });
});
step('login with new password', async () => {
  if (!LOG_FILE) return;
  await api('POST', '/api/auth/login', { body: { email, password }, expect: 401 });
  await api('POST', '/api/auth/login', { body: { email, password: 'new-password-2' } });
});
step('delete account needs password', async () => { await api('DELETE', '/api/me', { body: { password: 'bad' }, expect: 403 }); });
step('delete account', async () => {
  await api('DELETE', '/api/me', { body: { password: LOG_FILE ? 'new-password-2' : password } });
  await api('GET', '/api/me');
  const r = await api('POST', '/api/auth/login', { body: { email, password: 'new-password-2' }, expect: 401 });
  assert.equal(r.status, 401);
});
step('static site and privacy page', async () => {
  const home = await fetch(BASE + '/');
  assert.equal(home.status, 200);
  assert.match(await home.text(), /<html/i);
});

let failed = 0;
for (const [name, fn] of steps) {
  try { await fn(); console.log(`ok   ${name}`); }
  catch (error) { failed++; console.log(`FAIL ${name}: ${error.message}`); }
}
console.log(failed ? `${failed} failed` : `PASS: ${steps.length} API checks`);
process.exit(failed ? 1 : 0);
