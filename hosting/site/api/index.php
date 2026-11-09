<?php
// CAPSULE JSON API for hb.by (PHP). Reached through /api/* via .htaccess (rewritten to ?r=...).
// Settings, uploaded photos and throttle data live OUTSIDE the public site folder.
declare(strict_types=1);

ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: strict-origin-when-cross-origin');
header('X-Frame-Options: DENY');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');

const SESSION_COOKIE = 'capsule_sid';
const SESSION_DAYS = 30;
const PRIVACY_VERSION = '1.0';
const MAX_PHOTOS_PER_USER = 30;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
const MAX_JSON_BYTES = 4096;
// Bcrypt hash of a random string: used so a login for an unknown email takes as long as a real check.
const DUMMY_HASH = '$2y$12$BL5gFd8WW2aIwZFs3arGSexAN6GHK3agiu0Y1pFch0XJl5RCkGJV6';
const EMAIL_RE = '/^[^\s@<>()\[\],;:"]+@[^\s@<>()\[\],;:"]+\.[^\s@<>()\[\],;:"]{2,}$/';
const PHOTO_TYPES = [
    'image/jpeg' => 'jpg',
    'image/png' => 'png',
    'image/webp' => 'webp',
];
const PRODUCT_IDS = ['sweater', 'belt', 'gray-trousers', 'dress', 'blouse', 'trousers', 'lounge', 'jewelry', 'nails'];
const LOOK_IDS = ['together', 'mens', 'evening', 'weekend', 'dress'];
const SAMPLE_RESULTS = [
    'sweater' => ['sweater', 'belt', 'gray-trousers'],
    'blouse' => ['blouse', 'trousers', 'dress'],
    'dress' => ['dress', 'blouse', 'trousers'],
];
const DEFAULT_RESULTS = ['dress', 'blouse', 'trousers'];

// ---------- errors and responses ----------
final class ApiError extends RuntimeException
{
    public function __construct(public readonly int $status, string $message)
    {
        parent::__construct($message);
    }
}

function fail(int $status, string $message): never
{
    throw new ApiError($status, $message);
}

function send(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

// ---------- configuration and storage ----------
function cfg(): array
{
    static $config = null;
    if ($config === null) {
        $file = dirname(__DIR__, 3) . '/capsule-private/config.php';
        if (!is_file($file)) {
            send(['error' => 'Сервер не настроен.'], 500);
        }
        $config = require $file;
    }
    return $config;
}

function isProd(): bool
{
    return (cfg()['env'] ?? '') === 'production';
}

function dataDir(): string
{
    $dir = cfg()['data_dir'];
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
    }
    return $dir;
}

function uploadDir(): string
{
    return cfg()['upload_dir'];
}

function removeFile(string $fileName): void
{
    $path = uploadDir() . '/' . basename($fileName);
    if (is_file($path)) {
        unlink($path);
    }
}

function db(): PDO
{
    static $pdo = null;
    if ($pdo === null) {
        $c = cfg()['db'];
        $pdo = new PDO(
            "mysql:host={$c['host']};port={$c['port']};dbname={$c['name']};charset=utf8mb4",
            $c['user'],
            $c['password'],
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
        $pdo->exec("SET time_zone = '+00:00'");
    }
    return $pdo;
}

function one(string $sql, array $params = []): ?array
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    $row = $stmt->fetch();
    return $row === false ? null : $row;
}

function many(string $sql, array $params = []): array
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
    return $stmt->fetchAll();
}

function run(string $sql, array $params = []): void
{
    $stmt = db()->prepare($sql);
    $stmt->execute($params);
}

// Creates tables once (flag file). Same tables as schema.sql.
function migrate(): void
{
    $flag = dataDir() . '/schema-1.ok';
    if (is_file($flag)) {
        return;
    }
    foreach (schemaStatements() as $sql) {
        db()->exec($sql);
    }
    file_put_contents($flag, nowUtc());
}

function schemaStatements(): array
{
    return [
        "CREATE TABLE IF NOT EXISTS users (
            id INT UNSIGNED NOT NULL AUTO_INCREMENT,
            email VARCHAR(254) NOT NULL,
            name VARCHAR(60) NOT NULL,
            password_hash VARCHAR(100) NOT NULL,
            consent_at DATETIME NOT NULL,
            consent_version VARCHAR(20) NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            UNIQUE KEY uq_users_email (email)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS sessions (
            token_hash CHAR(64) NOT NULL,
            user_id INT UNSIGNED NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            expires_at DATETIME NOT NULL,
            PRIMARY KEY (token_hash),
            KEY ix_sessions_user (user_id),
            KEY ix_sessions_expires (expires_at),
            CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS saved_items (
            user_id INT UNSIGNED NOT NULL,
            item_id VARCHAR(64) NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id, item_id),
            CONSTRAINT fk_saved_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS photos (
            id CHAR(36) NOT NULL,
            user_id INT UNSIGNED NOT NULL,
            mime VARCHAR(20) NOT NULL,
            size_bytes INT UNSIGNED NOT NULL,
            file_name VARCHAR(80) NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY ix_photos_user (user_id),
            KEY ix_photos_created (created_at),
            CONSTRAINT fk_photos_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS fit_profiles (
            user_id INT UNSIGNED NOT NULL,
            height_cm SMALLINT UNSIGNED NOT NULL,
            bust_cm SMALLINT UNSIGNED NOT NULL,
            waist_cm SMALLINT UNSIGNED NOT NULL,
            hips_cm SMALLINT UNSIGNED NOT NULL,
            body_type VARCHAR(20) NOT NULL,
            size VARCHAR(4) NOT NULL,
            skin_tone VARCHAR(10) NOT NULL,
            hair_color VARCHAR(10) NOT NULL,
            color_type VARCHAR(20) NOT NULL,
            updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (user_id),
            CONSTRAINT fk_fit_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
        "CREATE TABLE IF NOT EXISTS password_resets (
            token_hash CHAR(64) NOT NULL,
            user_id INT UNSIGNED NOT NULL,
            created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            expires_at DATETIME NOT NULL,
            used_at DATETIME NULL,
            PRIMARY KEY (token_hash),
            KEY ix_resets_user (user_id),
            CONSTRAINT fk_resets_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci",
    ];
}

// ---------- helpers ----------
function nowUtc(int $offsetSeconds = 0): string
{
    return gmdate('Y-m-d H:i:s', time() + $offsetSeconds);
}

function sha256(string $value): string
{
    return hash('sha256', $value);
}

function randomToken(): string
{
    return rtrim(strtr(base64_encode(random_bytes(32)), '+/', '-_'), '=');
}

function uuid(): string
{
    $b = random_bytes(16);
    $b[6] = chr((ord($b[6]) & 0x0f) | 0x40);
    $b[8] = chr((ord($b[8]) & 0x3f) | 0x80);
    return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($b), 4));
}

// Character helpers without mbstring (not guaranteed on shared hosting).
function charCount(string $value): int
{
    return (int)preg_match_all('/./us', $value);
}

function firstChars(string $value, int $count): string
{
    return implode('', array_slice(preg_split('//u', $value, -1, PREG_SPLIT_NO_EMPTY) ?: [], 0, $count));
}

function str(mixed $value): string
{
    return is_scalar($value) ? trim((string)$value) : '';
}

function validateEmail(mixed $value): string
{
    $email = strtolower(str($value));
    if (strlen($email) > 254 || !preg_match(EMAIL_RE, $email)) {
        fail(400, 'Укажи корректную электронную почту.');
    }
    return $email;
}

function validatePassword(mixed $value): string
{
    $password = is_string($value) ? $value : '';
    if (charCount($password) < 8) {
        fail(400, 'Пароль должен содержать не менее 8 символов.');
    }
    // bcrypt only uses the first 72 bytes; refuse longer input instead of silently truncating it.
    if (strlen($password) > 72) {
        fail(400, 'Пароль слишком длинный (не более 72 байт).');
    }
    return $password;
}

function clientIp(): string
{
    // hb.by puts the site behind a proxy, so the real address comes from the forwarded header.
    $forwarded = trim(explode(',', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '')[0]);
    return $forwarded !== '' ? $forwarded : ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0');
}

// File-based throttling for credential endpoints (PHP has no shared memory between requests).
function throttle(string $key, int $limit = 10, int $windowSeconds = 900): void
{
    $dir = dataDir() . '/throttle';
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
    }
    $file = $dir . '/' . sha256($key);
    $now = time();
    $entry = is_file($file) ? json_decode((string)file_get_contents($file), true) : null;
    if (!is_array($entry) || ($entry['reset'] ?? 0) < $now) {
        $entry = ['count' => 0, 'reset' => $now + $windowSeconds];
    }
    $entry['count']++;
    file_put_contents($file, json_encode($entry), LOCK_EX);
    if ($entry['count'] > $limit) {
        fail(429, 'Слишком много попыток. Попробуй позже.');
    }
}

function cookieOptions(int $expires): array
{
    return [
        'expires' => $expires,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => isProd(),
    ];
}

function setSessionCookie(string $token): void
{
    setcookie(SESSION_COOKIE, $token, cookieOptions(time() + SESSION_DAYS * 86400));
}

function clearSessionCookie(): void
{
    setcookie(SESSION_COOKIE, '', cookieOptions(1));
}

function createSession(int $userId): string
{
    $token = randomToken();
    run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [sha256($token), $userId, nowUtc(SESSION_DAYS * 86400)]);
    return $token;
}

function currentUser(): ?array
{
    $token = $_COOKIE[SESSION_COOKIE] ?? '';
    if (!is_string($token) || $token === '') {
        return null;
    }
    return one(
        'SELECT u.id, u.email, u.name FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ?',
        [sha256($token), nowUtc()]
    );
}

function requireUser(): array
{
    $user = currentUser();
    if ($user === null) {
        fail(401, 'Войди в аккаунт, чтобы продолжить.');
    }
    return $user;
}

function publicUser(?array $user): ?array
{
    return $user ? ['name' => $user['name'], 'email' => $user['email']] : null;
}

function saveableIds(): array
{
    static $ids = null;
    if ($ids === null) {
        $moods = array_map(fn (int $i): string => sprintf('mood-%02d', $i), range(1, 20));
        $ids = array_fill_keys(array_merge(
            PRODUCT_IDS,
            LOOK_IDS,
            $moods,
            ['quote-1', 'quote-2', 'mascot', 'dress-look']
        ), true);
    }
    return $ids;
}

// Mail: PHP mail() in production (needs the hosting's sendmail; SMTP can replace it later).
// Outside production the message goes to a file if one is configured.
function sendMail(string $to, string $subject, string $text): void
{
    $c = cfg();
    if (isProd()) {
        $headers = implode("\r\n", [
            'From: ' . ($c['mail_from'] ?? 'CAPSULE <no-reply@capsule.by>'),
            'Content-Type: text/plain; charset=UTF-8',
            'Content-Transfer-Encoding: 8bit',
        ]);
        if (!mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $text, $headers)) {
            error_log('[mail] password reset message was not accepted by sendmail');
        }
        return;
    }
    if (!empty($c['dev_mail_file'])) {
        file_put_contents($c['dev_mail_file'], "to={$to}\nsubject={$subject}\n{$text}\n----\n", FILE_APPEND);
    }
}

function removeExpiredAndOldData(): void
{
    run('DELETE FROM sessions WHERE expires_at < ?', [nowUtc()]);
    run('DELETE FROM password_resets WHERE expires_at < ?', [nowUtc()]);
    $cutoff = nowUtc(-((int)cfg()['photo_retention_days']) * 86400);
    foreach (many('SELECT id, file_name FROM photos WHERE created_at < ?', [$cutoff]) as $photo) {
        run('DELETE FROM photos WHERE id = ?', [$photo['id']]);
        removeFile($photo['file_name']);
    }
}

// Runs housekeeping at most once an hour, piggybacking on normal traffic.
function maintenance(): void
{
    $stamp = dataDir() . '/cleanup.stamp';
    if (is_file($stamp) && filemtime($stamp) > time() - 3600) {
        return;
    }
    touch($stamp);
    try {
        removeExpiredAndOldData();
    } catch (Throwable $e) {
        error_log('[cleanup] ' . $e->getMessage());
    }
}

// ---------- handlers ----------
function register(array $b): never
{
    $email = validateEmail($b['email'] ?? null);
    $password = validatePassword($b['password'] ?? null);
    if (($b['consent'] ?? null) !== true) {
        fail(400, 'Нужно принять политику конфиденциальности.');
    }
    $name = str($b['name'] ?? null);
    if ($name === '') {
        $name = explode('@', $email)[0];
    }
    $name = trim(firstChars($name, 30));
    if ($name === '') {
        $name = 'Пользователь';
    }
    throttle('register:' . clientIp(), 20);
    if (one('SELECT id FROM users WHERE email = ?', [$email])) {
        fail(409, 'Аккаунт с такой почтой уже есть. Войди или восстанови пароль.');
    }
    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    run(
        'INSERT INTO users (email, name, password_hash, consent_at, consent_version) VALUES (?, ?, ?, ?, ?)',
        [$email, $name, $hash, nowUtc(), PRIVACY_VERSION]
    );
    $id = (int)db()->lastInsertId();
    setSessionCookie(createSession($id));
    send(['user' => publicUser(['name' => $name, 'email' => $email])], 201);
}

function login(array $b): never
{
    $email = strtolower(str($b['email'] ?? null));
    $password = is_string($b['password'] ?? null) ? $b['password'] : '';
    throttle('login:' . clientIp(), 30);
    throttle('login-email:' . $email, 10);
    $user = one('SELECT id, email, name, password_hash FROM users WHERE email = ?', [$email]);
    // Always run one bcrypt comparison so response time does not reveal whether the account exists.
    $ok = password_verify($password, $user ? $user['password_hash'] : DUMMY_HASH);
    if (!$user || !$ok) {
        fail(401, 'Неверная почта или пароль.');
    }
    setSessionCookie(createSession((int)$user['id']));
    send(['user' => publicUser($user)]);
}

function logout(): never
{
    $token = $_COOKIE[SESSION_COOKIE] ?? '';
    if (is_string($token) && $token !== '') {
        run('DELETE FROM sessions WHERE token_hash = ?', [sha256($token)]);
    }
    clearSessionCookie();
    send(['ok' => true]);
}

function forgot(array $b): never
{
    $email = strtolower(str($b['email'] ?? null));
    throttle('forgot:' . clientIp(), 10);
    if (preg_match(EMAIL_RE, $email)) {
        $user = one('SELECT id, email FROM users WHERE email = ?', [$email]);
        if ($user) {
            $token = randomToken();
            run('DELETE FROM password_resets WHERE user_id = ?', [$user['id']]);
            run(
                'INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)',
                [sha256($token), $user['id'], nowUtc(3600)]
            );
            $link = cfg()['site_url'] . '/?reset=' . $token;
            sendMail(
                $user['email'],
                'Восстановление пароля CAPSULE',
                "Чтобы задать новый пароль, открой ссылку в течение часа:\n{$link}\n\nЕсли это были не вы, просто проигнорируйте письмо."
            );
        }
    }
    // Same answer whether or not the account exists.
    send(['ok' => true]);
}

function resetPassword(array $b): never
{
    $token = str($b['token'] ?? null);
    $password = validatePassword($b['password'] ?? null);
    throttle('reset:' . clientIp(), 20);
    $row = $token !== '' ? one(
        'SELECT user_id FROM password_resets WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?',
        [sha256($token), nowUtc()]
    ) : null;
    if (!$row) {
        fail(400, 'Ссылка устарела или уже использована. Запроси новую.');
    }
    $hash = password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]);
    run('UPDATE users SET password_hash = ? WHERE id = ?', [$hash, $row['user_id']]);
    run('UPDATE password_resets SET used_at = ? WHERE user_id = ?', [nowUtc(), $row['user_id']]);
    run('DELETE FROM sessions WHERE user_id = ?', [$row['user_id']]);
    send(['ok' => true]);
}

// Deleting the account removes saved items, photo rows (cascade), photo files and sessions.
function deleteAccount(array $b): never
{
    $user = requireUser();
    $password = is_string($b['password'] ?? null) ? $b['password'] : '';
    $row = one('SELECT password_hash FROM users WHERE id = ?', [$user['id']]);
    if (!$row || !password_verify($password, $row['password_hash'])) {
        fail(403, 'Чтобы удалить данные, введи текущий пароль.');
    }
    $files = many('SELECT file_name FROM photos WHERE user_id = ?', [$user['id']]);
    run('DELETE FROM users WHERE id = ?', [$user['id']]);
    foreach ($files as $file) {
        removeFile($file['file_name']);
    }
    clearSessionCookie();
    send(['ok' => true]);
}

function savedList(): never
{
    $user = requireUser();
    $rows = many('SELECT item_id FROM saved_items WHERE user_id = ? ORDER BY created_at', [$user['id']]);
    send(['ids' => array_column($rows, 'item_id')]);
}

function savedId(string $id): string
{
    if (!isset(saveableIds()[$id])) {
        fail(400, 'Такой находки нет в каталоге.');
    }
    return $id;
}

function savedPut(string $id): never
{
    $user = requireUser();
    $id = savedId($id);
    run('INSERT IGNORE INTO saved_items (user_id, item_id) VALUES (?, ?)', [$user['id'], $id]);
    send(['ok' => true]);
}

function savedDelete(string $id): never
{
    $user = requireUser();
    $id = savedId($id);
    run('DELETE FROM saved_items WHERE user_id = ? AND item_id = ?', [$user['id'], $id]);
    send(['ok' => true]);
}

function photoLooksValid(string $mime, string $bytes): bool
{
    return match ($mime) {
        'image/jpeg' => str_starts_with($bytes, "\xFF\xD8\xFF"),
        'image/png' => str_starts_with($bytes, "\x89PNG"),
        'image/webp' => substr($bytes, 0, 4) === 'RIFF' && substr($bytes, 8, 4) === 'WEBP',
        default => false,
    };
}

function photoUpload(): never
{
    $user = requireUser();
    $mime = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
    if (!isset(PHOTO_TYPES[$mime])) {
        fail(400, 'Выбери фото в формате JPG, PNG или WebP.');
    }
    if ((int)($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_PHOTO_BYTES) {
        fail(413, 'Файл слишком большой (не более 10 МБ).');
    }
    $bytes = file_get_contents('php://input', false, null, 0, MAX_PHOTO_BYTES + 1);
    if ($bytes === false || $bytes === '') {
        fail(400, 'Выбери фото в формате JPG, PNG или WebP.');
    }
    if (strlen($bytes) > MAX_PHOTO_BYTES) {
        fail(413, 'Файл слишком большой (не более 10 МБ).');
    }
    if (!photoLooksValid($mime, $bytes)) {
        fail(400, 'Файл не похож на изображение.');
    }
    $count = one('SELECT COUNT(*) AS n FROM photos WHERE user_id = ?', [$user['id']]);
    if ((int)$count['n'] >= MAX_PHOTOS_PER_USER) {
        fail(409, 'Лимит фото достигнут. Удали старые фото, чтобы загрузить новое.');
    }
    $id = uuid();
    $fileName = $id . '.' . PHOTO_TYPES[$mime];
    $dir = uploadDir();
    if (!is_dir($dir)) {
        mkdir($dir, 0700, true);
    }
    file_put_contents($dir . '/' . $fileName, $bytes, LOCK_EX);
    chmod($dir . '/' . $fileName, 0600);
    run(
        'INSERT INTO photos (id, user_id, mime, size_bytes, file_name, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [$id, $user['id'], $mime, strlen($bytes), $fileName, nowUtc()]
    );
    send(['id' => $id], 201);
}

function ownPhoto(string $id, array $user): array
{
    if (!preg_match('/^[0-9a-f-]{36}$/i', $id)) {
        fail(404, 'Фото не найдено.');
    }
    $photo = one('SELECT id, mime, file_name FROM photos WHERE id = ? AND user_id = ?', [$id, $user['id']]);
    if (!$photo) {
        fail(404, 'Фото не найдено.');
    }
    return $photo;
}

function photoGet(string $id): never
{
    $photo = ownPhoto($id, requireUser());
    $path = uploadDir() . '/' . basename($photo['file_name']);
    if (!is_file($path)) {
        fail(404, 'Фото не найдено.');
    }
    header('Content-Type: ' . $photo['mime']);
    header('Cache-Control: private, no-store');
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
}

function photoDelete(string $id): never
{
    $photo = ownPhoto($id, requireUser());
    run('DELETE FROM photos WHERE id = ?', [$photo['id']]);
    removeFile($photo['file_name']);
    send(['ok' => true]);
}

// POST JSON helper for external AI services. Returns decoded JSON or throws.
function httpPostJson(string $url, array $payload, array $headers): array
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
        CURLOPT_HTTPHEADER => array_merge(['Content-Type: application/json'], $headers),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 25,
        CURLOPT_CONNECTTIMEOUT => 8,
    ]);
    $raw = curl_exec($ch);
    $status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
    $error = curl_error($ch);
    curl_close($ch);
    if ($raw === false || $status >= 400) {
        throw new RuntimeException("HTTP {$status} {$error}");
    }
    $data = json_decode((string)$raw, true);
    if (!is_array($data)) {
        throw new RuntimeException('Bad JSON from AI service');
    }
    return $data;
}

// Step 1: Yandex Vision classifies the garment on the photo. The photo goes ONLY to Yandex.
// Returns the top label, or null when the model is not configured or not confident.
function classifyPhoto(string $path): ?string
{
    $cfg = cfg()['vision'] ?? [];
    if (empty($cfg['api_key']) || empty($cfg['folder_id']) || empty($cfg['model'])) {
        return null;
    }
    $data = httpPostJson(
        $cfg['url'] ?? 'https://vision.api.cloud.yandex.net/vision/v1/batchAnalyze',
        [
            'folderId' => $cfg['folder_id'],
            'analyzeSpecs' => [[
                'content' => base64_encode((string)file_get_contents($path)),
                'features' => [['type' => 'CLASSIFICATION', 'classificationConfig' => ['model' => $cfg['model']]]],
            ]],
        ],
        ['Authorization: Api-Key ' . $cfg['api_key']]
    );
    $props = $data['results'][0]['results'][0]['classification']['properties'] ?? [];
    usort($props, fn ($a, $b) => ($b['probability'] ?? 0) <=> ($a['probability'] ?? 0));
    $top = $props[0] ?? null;
    if (!$top || ($top['probability'] ?? 0) < 0.4 || empty($top['name'])) {
        return null;
    }
    return (string)$top['name'];
}

// Step 2: DeepSeek (text only) picks catalog items that go with the category. Only the category text is sent.
function composeLook(string $category): ?array
{
    $cfg = cfg()['deepseek'] ?? [];
    if (empty($cfg['api_key'])) {
        return null;
    }
    $allowed = PRODUCT_IDS;
    $data = httpPostJson(
        ($cfg['url'] ?? 'https://api.deepseek.com') . '/chat/completions',
        [
            'model' => $cfg['model'] ?? 'deepseek-flash',
            'temperature' => 0.3,
            'response_format' => ['type' => 'json_object'],
            'messages' => [
                ['role' => 'system', 'content' => 'Ты стилист CAPSULE. Выбери 3 вещи из списка, которые хорошо сочетаются с вещью пользователя. Отвечай только JSON вида {"results":["id1","id2","id3"]}, используй только id из списка: ' . implode(', ', $allowed) . '.'],
                ['role' => 'user', 'content' => 'Вещь пользователя: ' . $category],
            ],
        ],
        ['Authorization: Bearer ' . $cfg['api_key']]
    );
    $content = $data['choices'][0]['message']['content'] ?? '';
    $parsed = json_decode((string)$content, true);
    $ids = is_array($parsed['results'] ?? null) ? $parsed['results'] : [];
    $valid = array_values(array_unique(array_filter($ids, fn ($id) => is_string($id) && in_array($id, $allowed, true))));
    return count($valid) > 0 ? array_slice($valid, 0, 3) : null;
}

// Support assistant (DeepSeek, text only). The model answers questions about CAPSULE and cannot act on accounts or orders.
const SUPPORT_PROMPT = 'Ты помощник сервиса CAPSULE (capsule.by) — сервиса подбора образов. Отвечай по-русски, коротко и дружелюбно.'
    . ' Что известно о сервисе: пользователь может сохранять понравившиеся вещи «В капсулу» после входа в аккаунт;'
    . ' вход и регистрация по почте и паролю; восстановление пароля по ссылке из письма (ссылка действует час);'
    . ' аккаунт можно удалить вместе с данными, для этого нужен текущий пароль; фото, которые загружают пользователи,'
    . ' хранятся до 30 дней, загрузить можно до 30 фото, форматы JPG, PNG, WebP, размер до 10 МБ.'
    . ' Сейчас распознавание фото по-настоящему не работает: поиск показывает демонстрационные подборки.'
    . ' Цены, наличие товаров и ссылки на магазины в демо-режиме не настоящие.'
    . ' Структура сайта: шапка с меню «Образы», «Вдохновение», «О нас», кнопкой поиска, сердечком «Избранное» и кнопкой «Войти»;'
    . ' главный экран «Готовый образ по фото» с кнопкой «Загрузить фото» и ссылкой «Как это работает»;'
    . ' разделы: «CAPSULE собирает цены, характеристики и фото покупателей со всех маркетплейсов» (сравнение цен в магазинах),'
    . ' «Капсулы от живых людей» (готовые образы от друзей бренда, пользователей и стилистов),'
    . ' «Собирай то, что любишь» / «Любимые магазины. Одно место» (логотипы магазинов), «Больше стиля. Больше возможностей».'
    . ' Маскот — розовый персонаж с сердечком в правом нижнем углу экрана; по нему открывается это окно чата.'
    . ' Ты и есть помощник в этом окне, отвечай как помощник CAPSULE, а не как маскот.'
    . ' Вопросы о фото: загрузить можно JPG, PNG, WebP до 10 МБ, потом выбрать похожие вещи и собрать образ.'
    . ' Ты не можешь менять аккаунты, возвращать деньги, отслеживать заказы или давать юридические гарантии.'
    . ' Не придумывай цены, сроки, условия доставки и возврата. Если не знаешь ответа или вопрос про оплату, заказ или персональные данные,'
    . ' честно скажи, что ответ уточняется, и предложи написать в поддержку.';

function supportChat(array $b): never
{
    throttle('support:' . clientIp(), 30, 3600);
    $cfg = cfg()['deepseek'] ?? [];
    if (empty($cfg['api_key'])) {
        fail(503, 'Помощник временно недоступен. Попробуйте позже.');
    }
    $messages = [];
    $input = is_array($b['messages'] ?? null) ? array_slice($b['messages'], -10) : [];
    foreach ($input as $m) {
        $role = is_array($m) ? ($m['role'] ?? '') : '';
        $content = is_array($m) ? firstChars(str($m['content'] ?? null), 1000) : '';
        if (in_array($role, ['user', 'assistant'], true) && $content !== '') {
            $messages[] = ['role' => $role, 'content' => $content];
        }
    }
    if (!$messages || $messages[array_key_last($messages)]['role'] !== 'user') {
        fail(400, 'Напиши вопрос.');
    }
    try {
        $data = httpPostJson(
            ($cfg['url'] ?? 'https://api.deepseek.com') . '/chat/completions',
            [
                'model' => $cfg['model'] ?? 'deepseek-flash',
                'temperature' => 0.4,
                'max_tokens' => 500,
                'messages' => array_merge([['role' => 'system', 'content' => SUPPORT_PROMPT]], $messages),
            ],
            ['Authorization: Bearer ' . $cfg['api_key']]
        );
    } catch (Throwable $e) {
        error_log('[support] ' . $e->getMessage());
        fail(502, 'Помощник не ответил. Попробуйте позже.');
    }
    $answer = trim((string)($data['choices'][0]['message']['content'] ?? ''));
    if ($answer === '') {
        fail(502, 'Помощник не ответил. Попробуйте позже.');
    }
    send(['answer' => $answer]);
}

// Search: sample ids use fixed demo sets. A user's photo goes through Yandex Vision + DeepSeek when configured,
// otherwise (or on any AI error) it falls back to the demo set.
function search(array $b): never
{
    if (array_key_exists('sampleId', $b)) {
        $sample = $b['sampleId'];
        if (!is_string($sample) || !isset(SAMPLE_RESULTS[$sample])) {
            fail(400, 'Неизвестный пример.');
        }
        send(['mode' => 'demo', 'results' => SAMPLE_RESULTS[$sample]]);
    }
    $user = currentUser();
    if ($user === null) {
        fail(401, 'Войди в аккаунт, чтобы искать по своему фото.');
    }
    $photo = ownPhoto(str($b['photoId'] ?? null), $user);
    $mode = 'demo';
    $results = DEFAULT_RESULTS;
    $category = null;
    try {
        $path = uploadDir() . '/' . basename($photo['file_name']);
        $category = is_file($path) ? classifyPhoto($path) : null;
        $ai = $category !== null ? composeLook($category) : null;
        if ($ai !== null) {
            $results = $ai;
            $mode = 'ai';
        }
    } catch (Throwable $e) {
        error_log('[ai] ' . $e->getMessage());
    }
    send(['mode' => $mode, 'photoId' => $photo['id'], 'category' => $category, 'results' => $results]);
}

// ---------- fit (virtual try-on profile) ----------
const FIT_BODY_TYPES = ['hourglass', 'triangle', 'oval', 'rectangle', 'inverted'];
const FIT_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL'];
const FIT_SKIN = ['light', 'fair', 'tan', 'brown', 'dark'];
const FIT_HAIR = ['blonde', 'brown', 'chestnut', 'black', 'red'];
const FIT_COLOR_TYPES = ['spring', 'summer', 'autumn', 'winter'];

function fitRange(mixed $v, int $min, int $max, string $label): int
{
    if (!is_numeric($v) || (int)$v < $min || (int)$v > $max) {
        fail(400, "Поле «{$label}» должно быть от {$min} до {$max}.");
    }
    return (int)$v;
}

function fitEnum(mixed $v, array $allowed, string $label): string
{
    $value = str($v);
    if (!in_array($value, $allowed, true)) {
        fail(400, "Некорректное значение поля «{$label}».");
    }
    return $value;
}

function fitRow(int $userId): ?array
{
    $row = one('SELECT height_cm, bust_cm, waist_cm, hips_cm, body_type, size, skin_tone, hair_color, color_type FROM fit_profiles WHERE user_id = ?', [$userId]);
    if ($row === null) {
        return null;
    }
    return [
        'height' => (int)$row['height_cm'],
        'bust' => (int)$row['bust_cm'],
        'waist' => (int)$row['waist_cm'],
        'hips' => (int)$row['hips_cm'],
        'bodyType' => $row['body_type'],
        'size' => $row['size'],
        'skin' => $row['skin_tone'],
        'hair' => $row['hair_color'],
        'colorType' => $row['color_type'],
    ];
}

function fitGet(): never
{
    $user = requireUser();
    send(['profile' => fitRow((int)$user['id'])]);
}

function fitPut(array $b): never
{
    $user = requireUser();
    $p = [
        'height' => fitRange($b['height'] ?? null, 140, 210, 'рост'),
        'bust' => fitRange($b['bust'] ?? null, 60, 140, 'грудь'),
        'waist' => fitRange($b['waist'] ?? null, 50, 130, 'талия'),
        'hips' => fitRange($b['hips'] ?? null, 70, 150, 'бёдра'),
        'bodyType' => fitEnum($b['bodyType'] ?? null, FIT_BODY_TYPES, 'тип фигуры'),
        'size' => fitEnum($b['size'] ?? null, FIT_SIZES, 'размер'),
        'skin' => fitEnum($b['skin'] ?? null, FIT_SKIN, 'цвет кожи'),
        'hair' => fitEnum($b['hair'] ?? null, FIT_HAIR, 'волосы'),
        'colorType' => fitEnum($b['colorType'] ?? null, FIT_COLOR_TYPES, 'цветотип'),
    ];
    run(
        'INSERT INTO fit_profiles (user_id, height_cm, bust_cm, waist_cm, hips_cm, body_type, size, skin_tone, hair_color, color_type)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE height_cm = VALUES(height_cm), bust_cm = VALUES(bust_cm), waist_cm = VALUES(waist_cm),
         hips_cm = VALUES(hips_cm), body_type = VALUES(body_type), size = VALUES(size), skin_tone = VALUES(skin_tone),
         hair_color = VALUES(hair_color), color_type = VALUES(color_type)',
        [$user['id'], $p['height'], $p['bust'], $p['waist'], $p['hips'], $p['bodyType'], $p['size'], $p['skin'], $p['hair'], $p['colorType']]
    );
    send(['ok' => true, 'profile' => fitRow((int)$user['id'])]);
}

// Renders the try-on image. No image-generation provider is configured yet, so this returns the
// shared base model with mode "demo"; the frontend then shows the parametric preview.
function fitRender(array $b): never
{
    $user = requireUser();
    throttle('fit-render:' . clientIp(), 30, 3600);
    $profile = fitRow((int)$user['id']);
    if ($profile === null) {
        fail(400, 'Сначала заполни параметры фигуры.');
    }
    send(['mode' => 'demo', 'image' => '/assets/fit-model.webp', 'profile' => $profile]);
}

// ---------- routing ----------
function dispatch(string $method, array $parts, array $b): void
{
    $a = $parts[0] ?? '';
    $c = $parts[1] ?? '';
    $n = count($parts);

    if ($method === 'GET' && $a === 'health' && $n === 1) {
        send(['ok' => true]);
    }
    if ($a === 'auth' && $n === 2 && $method === 'POST') {
        match ($c) {
            'register' => register($b),
            'login' => login($b),
            'logout' => logout(),
            'forgot' => forgot($b),
            'reset' => resetPassword($b),
            default => null,
        };
    }
    if ($a === 'me' && $n === 1) {
        if ($method === 'GET') {
            send(['user' => publicUser(currentUser())]);
        }
        if ($method === 'DELETE') {
            deleteAccount($b);
        }
    }
    if ($a === 'saved') {
        if ($n === 1 && $method === 'GET') savedList();
        if ($n === 2 && $method === 'PUT') savedPut($c);
        if ($n === 2 && $method === 'DELETE') savedDelete($c);
    }
    if ($a === 'photos') {
        if ($n === 1 && $method === 'POST') photoUpload();
        if ($n === 2 && $method === 'GET') photoGet($c);
        if ($n === 2 && $method === 'DELETE') photoDelete($c);
    }
    if ($a === 'fit' && $n === 2 && $c === 'profile') {
        if ($method === 'GET') fitGet();
        if ($method === 'PUT') fitPut($b);
    }
    if ($a === 'fit' && $n === 2 && $c === 'render' && $method === 'POST') {
        fitRender($b);
    }
    if ($a === 'support' && $n === 2 && $c === 'chat' && $method === 'POST') {
        supportChat($b);
    }
    if ($a === 'search' && $n === 1 && $method === 'POST') {
        search($b);
    }
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$route = trim((string)($_GET['r'] ?? ''), '/');
$parts = $route === '' ? [] : explode('/', $route);
$contentType = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
$hasBody = (int)($_SERVER['CONTENT_LENGTH'] ?? 0) > 0 || isset($_SERVER['HTTP_TRANSFER_ENCODING']);
$isPhotoUpload = $method === 'POST' && $parts === ['photos'];

try {
    // Only JSON for state-changing requests: a cross-site HTML form cannot send application/json.
    if (in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true) && $hasBody && !$isPhotoUpload && $contentType !== 'application/json') {
        fail(415, 'Ожидается JSON.');
    }
    $body = [];
    if ($hasBody && !$isPhotoUpload) {
        $raw = (string)file_get_contents('php://input', false, null, 0, MAX_JSON_BYTES + 1);
        if (strlen($raw) > MAX_JSON_BYTES) {
            fail(413, 'Запрос слишком большой.');
        }
        if (trim($raw) !== '') {
            $decoded = json_decode($raw, true);
            if (json_last_error() !== JSON_ERROR_NONE) {
                fail(400, 'Некорректный JSON.');
            }
            if (is_array($decoded)) {
                $body = $decoded;
            }
        }
    }
    migrate();
    maintenance();
    dispatch($method, $parts, $body);
    fail(404, 'Такого адреса нет.');
} catch (ApiError $e) {
    send(['error' => $e->getMessage()], $e->status);
} catch (Throwable $e) {
    error_log('[api] ' . $e->getMessage());
    send(['error' => 'Что-то пошло не так. Попробуй позже.'], 500);
}
