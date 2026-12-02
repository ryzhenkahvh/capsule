// CAPSULE server: JSON API (accounts, saved items, photo storage, demo search)
// plus static hosting of the built site from ../dist. Designed for a Node.js app on hb.by.
import express from 'express';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import nodemailer from 'nodemailer';
import { SAVEABLE_IDS } from './catalog.js';
import { getCatalog, searchPhoto } from './search/index.js';
import { exchangeRates } from './search/exchange.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const env = process.env;
const IS_PROD = env.NODE_ENV === 'production';
const PORT = Number(env.PORT || 8080);
const SITE_URL = (env.SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
const PUBLIC_DIR = env.PUBLIC_DIR || path.join(ROOT, 'dist');
const UPLOAD_DIR = path.resolve(env.UPLOAD_DIR || path.join(ROOT, 'storage', 'photos'));
const PRIVACY_VERSION = '1.0';
const SESSION_DAYS = 30;
const PHOTO_RETENTION_DAYS = Number(env.PHOTO_RETENTION_DAYS || 30);
const MAX_PHOTOS_PER_USER = 30;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const SESSION_COOKIE = 'capsule_sid';

const pool = mysql.createPool({
  host: env.DB_HOST || '127.0.0.1',
  port: Number(env.DB_PORT || 3306),
  user: env.DB_USER || 'capsule',
  password: env.DB_PASSWORD || '',
  database: env.DB_NAME || 'capsule',
  charset: 'utf8mb4',
  timezone: 'Z',
  connectionLimit: 5,
  namedPlaceholders: false,
});

const db = {
  one: async (sql, params = []) => (await pool.query(sql, params))[0][0] ?? null,
  many: async (sql, params = []) => (await pool.query(sql, params))[0],
  run: async (sql, params = []) => (await pool.query(sql, params))[0],
};

async function migrate() {
  const schema = await fs.readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const withoutComments = schema.split('\n').filter(line => !line.trim().startsWith('--')).join('\n');
  for (const statement of withoutComments.split(';').map(s => s.trim()).filter(s => /^CREATE TABLE/i.test(s))) {
    await pool.query(statement);
  }
}

// ---------- helpers ----------
const sha256 = value => crypto.createHash('sha256').update(value).digest('hex');
const randomToken = () => crypto.randomBytes(32).toString('base64url');
const nowPlusDays = days => new Date(Date.now() + days * 24 * 60 * 60 * 1000);
const EMAIL_RE = /^[^\s@<>()[\],;:"]+@[^\s@<>()[\],;:"]+\.[^\s@<>()[\],;:"]{2,}$/;
const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 12);

function httpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function validateEmail(value) {
  const email = String(value || '').trim().toLowerCase();
  if (email.length > 254 || !EMAIL_RE.test(email)) throw httpError(400, 'Укажи корректную электронную почту.');
  return email;
}

function validatePassword(value) {
  const password = typeof value === 'string' ? value : '';
  if (password.length < 8) throw httpError(400, 'Пароль должен содержать не менее 8 символов.');
  // bcrypt only uses the first 72 bytes; refuse longer input instead of silently truncating it.
  if (Buffer.byteLength(password, 'utf8') > 72) throw httpError(400, 'Пароль слишком длинный (не более 72 байт).');
  return password;
}

// Basic in-memory throttling for credential endpoints (single process on shared hosting).
const attempts = new Map();
function throttle(key, limit = 10, windowMs = 15 * 60 * 1000) {
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.reset < now) {
    attempts.set(key, { count: 1, reset: now + windowMs });
    return;
  }
  entry.count += 1;
  if (entry.count > limit) throw httpError(429, 'Слишком много попыток. Попробуй позже.');
}

function setSessionCookie(res, token) {
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: IS_PROD,
    path: '/',
    maxAge: SESSION_DAYS * 24 * 60 * 60 * 1000,
  });
}

async function createSession(userId) {
  const token = randomToken();
  await db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [sha256(token), userId, nowPlusDays(SESSION_DAYS)]);
  return token;
}

async function currentUser(req) {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;
  return db.one(
    `SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP()`,
    [sha256(token)]
  );
}

async function requireUser(req, res, next) {
  try {
    const user = await currentUser(req);
    if (!user) throw httpError(401, 'Войди в аккаунт, чтобы продолжить.');
    req.user = user;
    next();
  } catch (error) { next(error); }
}

function publicUser(user) {
  return user ? { name: user.name, email: user.email } : null;
}

// Minimal cookie parser, avoids another dependency.
function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map(part => part.trim()).filter(Boolean).map(part => {
    const index = part.indexOf('=');
    return [part.slice(0, index), decodeURIComponent(part.slice(index + 1))];
  }));
}

// Mail: SMTP when configured; otherwise the link is written to the server log (development only).
const mailer = env.SMTP_HOST ? nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: Number(env.SMTP_PORT || 587),
  secure: env.SMTP_SECURE === 'true',
  auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
}) : null;

async function sendMail(to, subject, text) {
  if (mailer) {
    await mailer.sendMail({ from: env.MAIL_FROM || 'CAPSULE <no-reply@capsule.by>', to, subject, text });
  } else if (!IS_PROD) {
    if (env.DEV_MAIL_FILE) await fs.appendFile(env.DEV_MAIL_FILE, `to=${to}\nsubject=${subject}\n${text}\n----\n`);
    console.log(`[dev-mail] to=${to} subject=${subject}`);
  } else {
    console.error('[mail] SMTP is not configured; message was not sent');
  }
}

// ---------- app ----------
const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  });
  if (IS_PROD) res.set('Strict-Transport-Security', 'max-age=31536000');
  req.cookies = parseCookies(req.headers.cookie);
  next();
});

app.use('/api', express.json({ limit: '4kb', type: 'application/json' }));

// Require JSON bodies for state-changing requests: a cross-site form cannot send application/json without a CORS preflight.
app.use('/api', (req, res, next) => {
  const hasBody = Boolean(req.headers['transfer-encoding'] || Number(req.headers['content-length'] || 0) > 0);
  const isPhotoUpload = req.method === 'POST' && req.path === '/photos';
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && hasBody && !isPhotoUpload && !req.is('application/json')) {
    return next(httpError(415, 'Ожидается JSON.'));
  }
  next();
});

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.get('/api/search-capabilities', (req, res) => res.json({ mode: 'server' }));
app.get('/api/exchange-rates', async (req, res) => {
  const rates = await exchangeRates.getRates();
  res.set('Cache-Control', 'no-store');
  res.json({ rates });
});

app.post('/api/auth/register', async (req, res, next) => {
  try {
    const email = validateEmail(req.body?.email);
    const password = validatePassword(req.body?.password);
    if (req.body?.consent !== true) throw httpError(400, 'Нужно принять политику конфиденциальности.');
    const name = String(req.body?.name || email.split('@')[0]).trim().slice(0, 30) || 'Пользователь';
    throttle(`register:${req.ip}`, 20);
    const existing = await db.one('SELECT id FROM users WHERE email = ?', [email]);
    if (existing) throw httpError(409, 'Аккаунт с такой почтой уже есть. Войди или восстанови пароль.');
    const hash = await bcrypt.hash(password, 12);
    const result = await db.run(
      'INSERT INTO users (email, name, password_hash, consent_at, consent_version) VALUES (?, ?, ?, UTC_TIMESTAMP(), ?)',
      [email, name, hash, PRIVACY_VERSION]
    );
    const token = await createSession(result.insertId);
    setSessionCookie(res, token);
    res.status(201).json({ user: publicUser({ name, email }) });
  } catch (error) { next(error); }
});

app.post('/api/auth/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    throttle(`login:${req.ip}`, 30);
    throttle(`login-email:${email}`, 10);
    const user = await db.one('SELECT id, email, name, password_hash FROM users WHERE email = ?', [email]);
    // Always run one bcrypt comparison so response time does not reveal whether the account exists.
    const ok = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    if (!user || !ok) throw httpError(401, 'Неверная почта или пароль.');
    const token = await createSession(user.id);
    setSessionCookie(res, token);
    res.json({ user: publicUser(user) });
  } catch (error) { next(error); }
});

app.post('/api/auth/logout', async (req, res, next) => {
  try {
    const token = req.cookies[SESSION_COOKIE];
    if (token) await db.run('DELETE FROM sessions WHERE token_hash = ?', [sha256(token)]);
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.post('/api/auth/forgot', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    throttle(`forgot:${req.ip}`, 10);
    if (EMAIL_RE.test(email)) {
      const user = await db.one('SELECT id, email FROM users WHERE email = ?', [email]);
      if (user) {
        const token = randomToken();
        await db.run('DELETE FROM password_resets WHERE user_id = ?', [user.id]);
        await db.run('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [sha256(token), user.id, nowPlusDays(1 / 24)]);
        const link = `${SITE_URL}/?reset=${token}`;
        await sendMail(user.email, 'Восстановление пароля CAPSULE', `Чтобы задать новый пароль, открой ссылку в течение часа:\n${link}\n\nЕсли это были не вы, просто проигнорируйте письмо.`);
      }
    }
    // Same answer whether or not the account exists.
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.post('/api/auth/reset', async (req, res, next) => {
  try {
    const token = String(req.body?.token || '');
    const password = validatePassword(req.body?.password);
    throttle(`reset:${req.ip}`, 20);
    const row = token ? await db.one(
      'SELECT user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > UTC_TIMESTAMP()',
      [sha256(token)]
    ) : null;
    if (!row) throw httpError(400, 'Ссылка устарела или уже использована. Запроси новую.');
    const hash = await bcrypt.hash(password, 12);
    await db.run('UPDATE users SET password_hash = ? WHERE id = ?', [hash, row.user_id]);
    await db.run('UPDATE password_resets SET used_at = UTC_TIMESTAMP() WHERE user_id = ?', [row.user_id]);
    await db.run('DELETE FROM sessions WHERE user_id = ?', [row.user_id]);
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get('/api/me', async (req, res, next) => {
  try {
    res.json({ user: publicUser(await currentUser(req)) });
  } catch (error) { next(error); }
});

// Deleting the account removes saved items, photos (via cascade + files) and sessions.
app.delete('/api/me', requireUser, async (req, res, next) => {
  try {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const user = await db.one('SELECT password_hash FROM users WHERE id = ?', [req.user.id]);
    if (!user || !(await bcrypt.compare(password, user.password_hash))) throw httpError(403, 'Чтобы удалить данные, введи текущий пароль.');
    const files = await db.many('SELECT file_name FROM photos WHERE user_id = ?', [req.user.id]);
    await db.run('DELETE FROM users WHERE id = ?', [req.user.id]);
    await Promise.all(files.map(f => fs.rm(path.join(UPLOAD_DIR, f.file_name), { force: true })));
    res.clearCookie(SESSION_COOKIE, { path: '/' });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.get('/api/saved', requireUser, async (req, res, next) => {
  try {
    const rows = await db.many('SELECT item_id FROM saved_items WHERE user_id = ? ORDER BY created_at', [req.user.id]);
    const ids = rows.map(r => r.item_id);
    let items = [];
    try { const catalog = await getCatalog(); items = ids.map(id => catalog.byId.get(id)).filter(Boolean); } catch (error) { console.error('[catalog]', error.message); }
    res.json({ ids, items });
  } catch (error) { next(error); }
});

async function savedId(req, deleting = false) {
  const id = String(req.params.id || '');
  if (deleting && id.length <= 64 && /^[A-Za-z0-9_-]+$/.test(id)) return id;
  if (!SAVEABLE_IDS.has(id) && !(await getCatalog()).byId.has(id)) throw httpError(400, 'Такой находки нет в каталоге.');
  return id;
}

app.put('/api/saved/:id', requireUser, async (req, res, next) => {
  try {
    const id = await savedId(req);
    await db.run('INSERT IGNORE INTO saved_items (user_id, item_id) VALUES (?, ?)', [req.user.id, id]);
    res.json({ ok: true });
  } catch (error) { next(error); }
});

app.delete('/api/saved/:id', requireUser, async (req, res, next) => {
  try {
    const id = await savedId(req, true);
    await db.run('DELETE FROM saved_items WHERE user_id = ? AND item_id = ?', [req.user.id, id]);
    res.json({ ok: true });
  } catch (error) { next(error); }
});

const PHOTO_TYPES = {
  'image/jpeg': { ext: 'jpg', check: b => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: 'png', check: b => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 },
  'image/webp': { ext: 'webp', check: b => b.toString('ascii', 0, 4) === 'RIFF' && b.toString('ascii', 8, 12) === 'WEBP' },
};

app.post('/api/photos', requireUser, express.raw({ type: Object.keys(PHOTO_TYPES), limit: MAX_PHOTO_BYTES }), async (req, res, next) => {
  try {
    const type = PHOTO_TYPES[req.headers['content-type']];
    const body = req.body;
    if (!type || !Buffer.isBuffer(body) || body.length === 0) throw httpError(400, 'Выбери фото в формате JPG, PNG или WebP.');
    if (!type.check(body)) throw httpError(400, 'Файл не похож на изображение.');
    const count = await db.one('SELECT COUNT(*) AS n FROM photos WHERE user_id = ?', [req.user.id]);
    if (count.n >= MAX_PHOTOS_PER_USER) throw httpError(409, 'Лимит фото достигнут. Удали старые фото, чтобы загрузить новое.');
    const id = crypto.randomUUID();
    const fileName = `${id}.${type.ext}`;
    await fs.mkdir(UPLOAD_DIR, { recursive: true, mode: 0o700 });
    await fs.writeFile(path.join(UPLOAD_DIR, fileName), body, { mode: 0o600 });
    await db.run('INSERT INTO photos (id, user_id, mime, size_bytes, file_name) VALUES (?, ?, ?, ?, ?)', [id, req.user.id, req.headers['content-type'], body.length, fileName]);
    res.status(201).json({ id });
  } catch (error) { next(error); }
});

async function ownPhoto(req) {
  const id = String(req.params.id || '');
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw httpError(404, 'Фото не найдено.');
  const photo = await db.one('SELECT id, mime, file_name FROM photos WHERE id = ? AND user_id = ?', [id, req.user.id]);
  if (!photo) throw httpError(404, 'Фото не найдено.');
  return photo;
}

app.get('/api/photos/:id', requireUser, async (req, res, next) => {
  try {
    const photo = await ownPhoto(req);
    res.set({ 'Cache-Control': 'private, no-store', 'Content-Type': photo.mime });
    res.sendFile(path.join(UPLOAD_DIR, photo.file_name));
  } catch (error) { next(error); }
});

app.delete('/api/photos/:id', requireUser, async (req, res, next) => {
  try {
    const photo = await ownPhoto(req);
    await db.run('DELETE FROM photos WHERE id = ?', [photo.id]);
    await fs.rm(path.join(UPLOAD_DIR, photo.file_name), { force: true });
    res.json({ ok: true });
  } catch (error) { next(error); }
});

// Visual search: sample or a photo owned by the signed-in user. One inference at a time
// protects a small hosting instance from running out of memory.
const SAMPLE_PHOTOS = { sweater: 'sweater.webp', dress: 'dress.webp', blouse: 'blouse.webp' };
let searchRunning = false;
app.post('/api/search', async (req, res, next) => {
  let locked = false;
  try {
    throttle(`search:${req.ip}`, 60, 15 * 60 * 1000);
    const sample = req.body?.sampleId;
    let file;
    let photoId;
    if (sample !== undefined) {
      if (!Object.hasOwn(SAMPLE_PHOTOS, sample)) throw httpError(400, 'Неизвестный пример.');
      file = path.join(ROOT, 'assets', SAMPLE_PHOTOS[sample]);
    } else {
      const user = await currentUser(req);
      if (!user) throw httpError(401, 'Войди в аккаунт, чтобы искать по своему фото.');
      const photo = await ownPhoto({ params: { id: req.body?.photoId }, user });
      photoId = photo.id;
      file = path.join(UPLOAD_DIR, photo.file_name);
    }
    if (searchRunning) throw httpError(429, 'Поиск занят. Попробуй ещё раз через несколько секунд.');
    searchRunning = true; locked = true;
    const bytes = await fs.readFile(file);
    let searchResult;
    try { searchResult = await searchPhoto(bytes, { category: req.body?.category || null, audience: req.body?.audience || 'all', color: req.body?.color || 'any' }); }
    catch (error) {
      if (/Input buffer|pixel limit|unsupported image|corrupt|Invalid image/i.test(error.message)) throw httpError(400, 'Не удалось прочитать фото. Выбери другое изображение.');
      throw error;
    }
    res.set('Cache-Control', 'private, no-store');
    res.json({ mode: 'visual', photoId, ...searchResult });
  } catch (error) { next(error); }
  finally { if (locked) searchRunning = false; }
});

// Static site (built by Vite) with SPA-style fallback for the main page.
app.use(express.static(PUBLIC_DIR, { index: 'index.html', maxAge: '1h', setHeaders: (res, file) => {
  if (file.includes(`${path.sep}assets${path.sep}`)) res.set('Cache-Control', 'public, max-age=31536000, immutable');
} }));
app.use('/api', (req, res) => res.status(404).json({ error: 'Такого адреса нет.' }));
app.get(/^\/(?!api\/).*/, (req, res, next) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'), err => err && next());
});

// JSON error handler for API routes.
app.use((error, req, res, next) => {
  if (req.path.startsWith('/api/')) {
    const status = error.status || (error.type === 'entity.too.large' ? 413 : error.type === 'entity.parse.failed' ? 400 : 500);
    if (status >= 500) console.error(error);
    const message = status === 413 ? 'Файл слишком большой (не более 10 МБ).' : status >= 500 ? 'Что-то пошло не так. Попробуй позже.' : error.message;
    return res.status(status).json({ error: message });
  }
  console.error(error);
  res.status(500).send('Server error');
});

// Housekeeping: expired sessions, reset tokens and old photos.
async function cleanup() {
  try {
    await db.run('DELETE FROM sessions WHERE expires_at < UTC_TIMESTAMP()');
    await db.run('DELETE FROM password_resets WHERE expires_at < UTC_TIMESTAMP()');
    const old = await db.many('SELECT id, file_name FROM photos WHERE created_at < UTC_TIMESTAMP() - INTERVAL ? DAY', [PHOTO_RETENTION_DAYS]);
    for (const photo of old) {
      await db.run('DELETE FROM photos WHERE id = ?', [photo.id]);
      await fs.rm(path.join(UPLOAD_DIR, photo.file_name), { force: true });
    }
  } catch (error) { console.error('[cleanup]', error.message); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await migrate();
  setInterval(cleanup, 60 * 60 * 1000).unref();
  cleanup();
  app.listen(PORT, '0.0.0.0', () => console.log(`CAPSULE server on :${PORT}`));
}

export { app, migrate, db, pool };
