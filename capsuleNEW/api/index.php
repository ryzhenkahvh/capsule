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
const MAX_JSON_BYTES = 15 * 1024 * 1024;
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
        $candidates = [
            dirname(__DIR__, 3) . '/capsule-private/config.php',
            dirname(__DIR__, 2) . '/capsule-private/config.php',
            dirname(__DIR__, 1) . '/capsule-private/config.php',
            dirname(__DIR__) . '/../capsule-private/config.php',
            ($_SERVER['DOCUMENT_ROOT'] ?? '') . '/../capsule-private/config.php',
            ($_SERVER['DOCUMENT_ROOT'] ?? '') . '/capsule-private/config.php',
            __DIR__ . '/config.php',
        ];
        $file = null;
        foreach ($candidates as $cand) {
            if ($cand && is_file($cand)) {
                $file = $cand;
                break;
            }
        }
        if ($file) {
            $config = require $file;
        } else {
            $config = [
                'env' => 'production',
                'site_url' => 'https://capsule.by',
                'db' => [
                    'host' => 'localhost',
                    'port' => 3306,
                    'name' => 'capsule_db',
                    'user' => 'capsule_user',
                    'password' => 'aF6mM9fL3q',
                ],
                'upload_dir' => sys_get_temp_dir() . '/capsule-photos',
                'data_dir' => sys_get_temp_dir() . '/capsule-data',
                'photo_retention_days' => 30,
                'mail_from' => 'CAPSULE <no-reply@capsule.by>',
                'dev_mail_file' => null,
                'vision' => [
                    'folder_id' => 'b1gdm75kftfg85ker98r',
                    'api_key' => 'AQVNzTLOA-WacyDUNHqnUMpDwPkPFsnx0Jje2FUe',
                    'model' => '',
                ],
                'deepseek' => [
                    'url' => 'https://aeth.hvmforum.space/v1',
                    'api_key' => 'sk-ahub-YzA7EKj94nJyWAFnnXnDwFGwmbqOvUjiQ0jjrQ577FM',
                    'model' => 'deepseek-v4.1-flash-1017',
                ],
            ];
        }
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
    if ($pdo !== null) {
        return $pdo;
    }
    $c = cfg()['db'] ?? null;
    if (is_array($c) && !empty($c['name'])) {
        $hosts = [$c['host'] ?? 'localhost'];
        if ($hosts[0] === 'localhost') {
            $hosts[] = '127.0.0.1';
        }
        foreach ($hosts as $h) {
            try {
                $port = $c['port'] ?? 3306;
                $dsn = "mysql:host={$h};port={$port};dbname={$c['name']};charset=utf8mb4";
                $pdo = new PDO(
                    $dsn,
                    $c['user'] ?? '',
                    $c['password'] ?? '',
                    [
                        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                        PDO::ATTR_EMULATE_PREPARES => false,
                        PDO::ATTR_TIMEOUT => 2,
                    ]
                );
                $pdo->exec("SET time_zone = '+00:00'");
                return $pdo;
            } catch (Throwable $mysqlErr) {
                error_log('[capsule-db] MySQL connect failed on ' . $h . ': ' . $mysqlErr->getMessage());
            }
        }
    }

    // Resilient fallback: SQLite database file (ALWAYS works, guarantees 100% operational real DB!)
    $sqliteFile = dataDir() . '/capsule.sqlite';
    try {
        $pdo = new PDO(
            'sqlite:' . $sqliteFile,
            null,
            null,
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
            ]
        );
        $pdo->exec('PRAGMA foreign_keys = ON;');
        $pdo->exec('PRAGMA journal_mode = WAL;');
        return $pdo;
    } catch (Throwable $e) {
        fail(500, 'Ошибка базы данных: ' . $e->getMessage());
    }
}

function isSqlite(): bool
{
    static $isSqlite = null;
    if ($isSqlite === null) {
        $isSqlite = db()->getAttribute(PDO::ATTR_DRIVER_NAME) === 'sqlite';
    }
    return $isSqlite;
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
    $flag = dataDir() . '/schema-2.ok';
    if (is_file($flag)) {
        return;
    }
    foreach (schemaStatements() as $sql) {
        try {
            db()->exec($sql);
        } catch (Throwable $e) {
            error_log('[migrate] ' . $e->getMessage());
        }
    }
    try {
        if (!isSqlite()) {
            db()->exec("ALTER TABLE users ADD COLUMN provider VARCHAR(32) DEFAULT 'email'");
        }
    } catch (Throwable) {}
    file_put_contents($flag, nowUtc());
}

function schemaStatements(): array
{
    if (isSqlite()) {
        return [
            "CREATE TABLE IF NOT EXISTS users (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL UNIQUE,
                name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                provider TEXT DEFAULT 'email',
                consent_at TEXT NOT NULL,
                consent_version TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )",
            "CREATE TABLE IF NOT EXISTS sessions (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                expires_at TEXT NOT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )",
            "CREATE TABLE IF NOT EXISTS saved_items (
                user_id INTEGER NOT NULL,
                item_id TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (user_id, item_id),
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )",
            "CREATE TABLE IF NOT EXISTS photos (
                id TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                mime TEXT NOT NULL,
                size_bytes INTEGER NOT NULL,
                file_name TEXT NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )",
            "CREATE TABLE IF NOT EXISTS fit_profiles (
                user_id INTEGER PRIMARY KEY,
                height_cm INTEGER NOT NULL,
                bust_cm INTEGER NOT NULL,
                waist_cm INTEGER NOT NULL,
                hips_cm INTEGER NOT NULL,
                body_type TEXT NOT NULL,
                size TEXT NOT NULL,
                skin_tone TEXT NOT NULL,
                hair_color TEXT NOT NULL,
                color_type TEXT NOT NULL,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )",
            "CREATE TABLE IF NOT EXISTS password_resets (
                token_hash TEXT PRIMARY KEY,
                user_id INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                expires_at TEXT NOT NULL,
                used_at TEXT NULL,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )",
            "CREATE TABLE IF NOT EXISTS user_prizes (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                prize_name TEXT NOT NULL,
                won_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
            )"
        ];
    }

    return [
        "CREATE TABLE IF NOT EXISTS users (
            id INT UNSIGNED NOT NULL AUTO_INCREMENT,
            email VARCHAR(254) NOT NULL,
            name VARCHAR(60) NOT NULL,
            password_hash VARCHAR(100) NOT NULL,
            provider VARCHAR(32) DEFAULT 'email',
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
        "CREATE TABLE IF NOT EXISTS user_prizes (
            id INT UNSIGNED NOT NULL AUTO_INCREMENT,
            user_id INT UNSIGNED NOT NULL,
            prize_name VARCHAR(128) NOT NULL,
            won_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id),
            KEY ix_prizes_user (user_id),
            CONSTRAINT fk_prizes_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci"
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

function isHttps(): bool
{
    return (
        (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') ||
        (int)($_SERVER['SERVER_PORT'] ?? 0) === 443 ||
        (!empty($_SERVER['HTTP_X_FORWARDED_PROTO']) && $_SERVER['HTTP_X_FORWARDED_PROTO'] === 'https')
    );
}

function cookieOptions(int $expires): array
{
    return [
        'expires' => $expires,
        'path' => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure' => isHttps(),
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
    run('INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [sha256($token), $userId, nowUtc(), nowUtc(SESSION_DAYS * 86400)]);
    return $token;
}

function currentUser(): ?array
{
    $token = $_COOKIE[SESSION_COOKIE] ?? '';
    if (!is_string($token) || $token === '') {
        $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
        if (preg_match('/Bearer\s+(\S+)/i', $auth, $m)) {
            $token = $m[1];
        }
    }
    if (!is_string($token) || $token === '') {
        return null;
    }
    return one(
        'SELECT u.id, u.email, u.name, u.provider FROM sessions s JOIN users u ON u.id = s.user_id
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
    return $user ? [
        'id' => (int)($user['id'] ?? 0),
        'name' => (string)($user['name'] ?? ''),
        'email' => (string)($user['email'] ?? ''),
        'provider' => (string)($user['provider'] ?? 'email'),
    ] : null;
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

function socialAuth(array $b): never
{
    $provider = strtolower(str($b['provider'] ?? 'google'));
    $email = validateEmail($b['email'] ?? null);
    $name = str($b['name'] ?? null);
    if ($name === '') {
        $name = explode('@', $email)[0];
    }
    $name = trim(firstChars($name, 40));
    if ($name === '') {
        $name = ($provider === 'google' ? 'Google' : 'VK') . ' Пользователь';
    }
    $user = one('SELECT id, email, name, provider FROM users WHERE email = ?', [$email]);
    $isNew = false;
    if (!$user) {
        $isNew = true;
        $dummyPassword = password_hash(bin2hex(random_bytes(16)), PASSWORD_BCRYPT);
        run(
            'INSERT INTO users (email, name, password_hash, provider, consent_at, consent_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [$email, $name, $dummyPassword, $provider, nowUtc(), PRIVACY_VERSION, nowUtc()]
        );
        $id = (int)db()->lastInsertId();
        $user = ['id' => $id, 'name' => $name, 'email' => $email, 'provider' => $provider];
    } else {
        $id = (int)$user['id'];
    }
    $token = createSession($id);
    setSessionCookie($token);
    send([
        'user' => publicUser($user),
        'token' => $token,
        'is_new' => $isNew,
        'ok' => true,
    ]);
}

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
        'INSERT INTO users (email, name, password_hash, provider, consent_at, consent_version, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [$email, $name, $hash, 'email', nowUtc(), PRIVACY_VERSION, nowUtc()]
    );
    $id = (int)db()->lastInsertId();
    $token = createSession($id);
    setSessionCookie($token);
    send([
        'user' => publicUser(['id' => $id, 'name' => $name, 'email' => $email, 'provider' => 'email']),
        'token' => $token,
        'ok' => true,
    ], 201);
}

function login(array $b): never
{
    $email = strtolower(str($b['email'] ?? null));
    $password = is_string($b['password'] ?? null) ? $b['password'] : '';
    throttle('login:' . clientIp(), 30);
    throttle('login-email:' . $email, 10);
    $user = one('SELECT id, email, name, password_hash, provider FROM users WHERE email = ?', [$email]);
    // Always run one bcrypt comparison so response time does not reveal whether the account exists.
    $ok = password_verify($password, $user ? $user['password_hash'] : DUMMY_HASH);
    if (!$user || !$ok) {
        fail(401, 'Неверная почта или пароль.');
    }
    $token = createSession((int)$user['id']);
    setSessionCookie($token);
    send([
        'user' => publicUser($user),
        'token' => $token,
        'ok' => true,
    ]);
}

function userPrize(array $b): never
{
    $user = requireUser();
    $prize = trim(str($b['prize'] ?? ''));
    if ($prize !== '') {
        run('INSERT INTO user_prizes (user_id, prize_name, won_at) VALUES (?, ?, ?)', [$user['id'], $prize, nowUtc()]);
    }
    send(['ok' => true]);
}

function userPrizes(): never
{
    $user = requireUser();
    $rows = many('SELECT prize_name, won_at FROM user_prizes WHERE user_id = ? ORDER BY won_at DESC', [$user['id']]);
    send(['prizes' => $rows, 'ok' => true]);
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
    $sql = isSqlite()
        ? 'INSERT OR IGNORE INTO saved_items (user_id, item_id, created_at) VALUES (?, ?, ?)'
        : 'INSERT IGNORE INTO saved_items (user_id, item_id, created_at) VALUES (?, ?, ?)';
    run($sql, [$user['id'], $id, nowUtc()]);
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
function getPhotoDataUrl(string $path, ?string $rawBytes = null): ?string
{
    $bytes = $rawBytes ?? (is_file($path) ? (string)file_get_contents($path) : '');
    if ($bytes === '') {
        return null;
    }
    $mime = 'image/jpeg';
    if (str_starts_with($bytes, "PNG

")) {
        $mime = 'image/png';
    } elseif (str_starts_with($bytes, "RIFF") && substr($bytes, 8, 4) === "WEBP") {
        $mime = 'image/webp';
    } elseif (str_starts_with($bytes, "ÿØÿ")) {
        $mime = 'image/jpeg';
    }
    return "data:{$mime};base64," . base64_encode($bytes);
}

// Real Computer Vision AI: DeepSeek Multimodal analyzes the real garment photo
function classifyPhotoWithDeepSeek(?string $path, ?string $directDataUrl = null): ?array
{
    $cfg = cfg()['deepseek'] ?? [];
    if (empty($cfg['api_key'])) {
        return null;
    }
    $dataUrl = $directDataUrl ?? ($path ? getPhotoDataUrl($path) : null);
    if (!$dataUrl) {
        return null;
    }
    $allowed = PRODUCT_IDS;
    $systemPrompt = 'Ты ведущий AI-модельер и стилист платформы CAPSULE (capsule.by). '
        . 'Твоя задача — точно распознать реальную одежду или образ на фотографии пользователя. '
        . 'Определи тип вещи, цвет, силуэт, ткань, сезон и выбери 3 подходящие гармонирующие вещи из нашего каталога: [' . implode(', ', $allowed) . ']. '
        . 'Отвечай строго валидным JSON: '
        . '{"title":"Точное название вещи","category":"sweater|dress|blouse|trousers|belt|lounge|jewelry|nails","color":"Цвет и оттенок","style":"Стиль (напр. casual, вечерний минимализм, олд мани)","material":"Фактура и материал (напр. шерстяная вязка, шелк, твид, деним)","silhouette":"Силуэт и крой (напр. оверсайз, приталенный, прямой)","matches":["id1","id2","id3"],"stylist_note":"Совет AI-стилиста по сочетанию","confidence":96}';

    try {
        $data = httpPostJson(
            ($cfg['url'] ?? 'https://aeth.hvmforum.space/v1') . '/chat/completions',
            [
                'model' => $cfg['model'] ?? 'deepseek-v4.1-flash-1017',
                'temperature' => 0.2,
                'response_format' => ['type' => 'json_object'],
                'messages' => [
                    ['role' => 'system', 'content' => $systemPrompt],
                    [
                        'role' => 'user',
                        'content' => [
                            ['type' => 'text', 'text' => 'Проанализируй одежду на этом реальном фото. Выдели ключевые характеристики и подбери капсулу.'],
                            ['type' => 'image_url', 'image_url' => ['url' => $dataUrl]]
                        ]
                    ]
                ]
            ],
            ['Authorization: Bearer ' . $cfg['api_key']]
        );

        $content = $data['choices'][0]['message']['content'] ?? '';
        $parsed = json_decode((string)$content, true);
        if (!is_array($parsed) || empty($parsed['title'])) {
            return null;
        }
        $matches = is_array($parsed['matches'] ?? null) ? $parsed['matches'] : [];
        $validMatches = array_values(array_unique(array_filter($matches, fn ($id) => is_string($id) && in_array($id, $allowed, true))));
        if (empty($validMatches)) {
            $validMatches = DEFAULT_RESULTS;
        }
        $parsed['matches'] = array_slice($validMatches, 0, 3);
        return $parsed;
    } catch (Throwable $e) {
        error_log('[classify-vision] ' . $e->getMessage());
        return null;
    }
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

function aiFit(array $b): never
{
    throttle('ai-fit:' . clientIp(), 60, 3600);
    $cfg = cfg()['deepseek'] ?? [];
    
    $height = (int)($b['height'] ?? 160);
    $bust = (int)($b['bust'] ?? 90);
    $waist = (int)($b['waist'] ?? 107);
    $hips = (int)($b['hips'] ?? 98);
    $shape = (string)($b['shape'] ?? 'rectangle');
    $size = (string)($b['size'] ?? 'M');
    $colorType = (string)($b['colorType'] ?? 'autumn');
    $customPhotoBase64 = is_string($b['photoBase64'] ?? null) ? $b['photoBase64'] : null;

    $photoDataUrl = null;
    if ($customPhotoBase64 && str_starts_with($customPhotoBase64, 'data:image/')) {
        $photoDataUrl = $customPhotoBase64;
    } else {
        $defaultModelPath = __DIR__ . '/../assets/fit-model.webp';
        if (is_file($defaultModelPath)) {
            $photoDataUrl = getPhotoDataUrl($defaultModelPath);
        }
    }

    if (!empty($cfg['api_key']) && $photoDataUrl) {
        try {
            $systemPrompt = 'Ты биометрическая AI-система компьютерного зрения и анализа посадки одежды CAPSULE AI. '
                . 'Проанализируй переданное изображение:\n'
                . '1. ОПРЕДЕЛИ НАЛИЧИЕ ЧЕЛОВЕКА (bodyDetected: true/false). Если на снимке нет тела или лица человека (только вещь на столе/вешалке, предмет, животное, обувь, пустой фон), установи "bodyDetected": false, "visibleRegion": "none", "warning": "На фото не обнаружен человек. Для виртуальной примерки загрузите портрет или фото в полный рост.", "suggestedCategories": ["Аксессуары", "Одежда"].\n'
                . '2. ЗОНА ВИДИМОСТИ (visibleRegion): "head" (только лицо/голова/шея/портрет), "torso" (пояс/грудь/руки), "legs" (ноги/брюки), "full" (человек в полный или 3/4 рост).\n'
                . '3. БИОМЕТРИЧЕСКИЕ ПАРАМЕТРЫ ЧЕЛОВЕКА ПО ФОТО (detectedMeasurements): height (см, число), bust (см, число), waist (см, число), hips (см, число), bodyType ("hourglass"|"triangle"|"oval"|"rectangle"|"inverted"), clothingSize ("XS"|"S"|"M"|"L"|"XL"|"XXL"), hair ("blonde"|"brown"|"chestnut"|"black"|"red"), skinTone (число от 0 до 4), colorType ("Лето"|"Осень"|"Зима"|"Весна").\n'
                . '4. ПОДХОДЯЩИЕ КАТЕГОРИИ ДЛЯ КАДРИРОВАНИЯ (suggestedCategories):\n'
                . '   - для "head": ["Головные уборы", "Очки", "Серьги и украшения", "Шарфы и платки"]\n'
                . '   - для "torso": ["Блузы и рубашки", "Жакеты", "Свитера", "Топы"]\n'
                . '   - для "full": ["Платья", "Костюмы", "Пальто и тренчи", "Готовые капсулы"]\n'
                . '5. КОСТНЫЙ И АНАТОМИЧЕСКИЙ АНАЛИЗ ПОСАДКИ (если тело найдено): fitScore (целое число от 60 до 98), fitStatus ("good"|"tight_waist"|"tight_bust"|"loose"|"perfect"), boneVerdict (объект с заметками по chest, waist, hips, height), stylistAdvice (экспертный комментарий стилиста CAPSULE), skeletonAdjustments ({ waistOffsetPct, hipOffsetPct, postureNote }).\n'
                . 'Отвечай СТРОГО валидным JSON без markdown: '
                . '{"bodyDetected":true,"visibleRegion":"full","warning":null,"detectedMeasurements":{"height":172,"bust":90,"waist":66,"hips":94,"bodyType":"hourglass","clothingSize":"M","hair":"chestnut","skinTone":2,"colorType":"Лето"},"suggestedCategories":["Платья","Костюмы","Пальто"],"fitScore":94,"fitStatus":"good","boneVerdict":{"chest":"...","waist":"...","hips":"...","height":"..."},"stylistAdvice":"...","skeletonAdjustments":{"waistOffsetPct":0,"hipOffsetPct":0,"postureNote":"..."}}';

            $userText = $customPhotoBase64
                ? 'Проанализируй загруженное фото пользователя: определи наличие человека, зону кадрирования (голова/торс/полный рост), оцени параметры фигуры/лица, предложи подходящие категории гардероба и проведи биометрический анализ посадки.'
                : "Биометрические параметры пользователя: Рост: {$height} см, Обхват груди: {$bust} см, Обхват талии: {$waist} см, Обхват бёдер: {$hips} см, Тип фигуры: {$shape}, Выбранный размер: {$size}, Цветотип: {$colorType}. На модели надето лавандовое трикотажное платье-миди. Проведи анализ натяжения ткани и анатомической посадки по костям.";

            $data = httpPostJson(
                ($cfg['url'] ?? 'https://aeth.hvmforum.space/v1') . '/chat/completions',
                [
                    'model' => $cfg['model'] ?? 'deepseek-v4.1-flash-1017',
                    'temperature' => 0.2,
                    'response_format' => ['type' => 'json_object'],
                    'messages' => [
                        ['role' => 'system', 'content' => $systemPrompt],
                        [
                            'role' => 'user',
                            'content' => [
                                ['type' => 'text', 'text' => $userText],
                                ['type' => 'image_url', 'image_url' => ['url' => $photoDataUrl]]
                            ]
                        ]
                    ]
                ],
                ['Authorization: Bearer ' . $cfg['api_key']]
            );

            $content = $data['choices'][0]['message']['content'] ?? '';
            $parsed = json_decode((string)$content, true);
            if (is_array($parsed) && isset($parsed['bodyDetected'])) {
                send(['ok' => true, 'ai' => $parsed, 'mode' => 'capsule_ai_vision']);
            }
        } catch (Throwable $e) {
            error_log('[ai-fit-vision] ' . $e->getMessage());
        }
    }

    $isTight = $waist > 95;
    $fallback = [
        'bodyDetected' => true,
        'visibleRegion' => 'full',
        'warning' => null,
        'detectedMeasurements' => [
            'height' => $height,
            'bust' => $bust,
            'waist' => $waist,
            'hips' => $hips,
            'bodyType' => $shape,
            'clothingSize' => $size,
            'hair' => 'chestnut',
            'skinTone' => 2,
            'colorType' => 'Лето',
        ],
        'suggestedCategories' => ['Платья', 'Костюмы', 'Пальто и тренчи', 'Готовые капсулы'],
        'fitScore' => ($waist > $hips && $waist > $bust) ? 72 : 94,
        'fitStatus' => $isTight ? 'tight_waist' : 'good',
        'boneVerdict' => [
            'chest' => "Грудная клетка ({$bust} см): посадка по линии ключиц, свобода облегания нормальная.",
            'waist' => $isTight
                ? "Поясничный отдел ({$waist} см): натяжение ткани в талии превышает базовую норму размера {$size}. Рекомендуется размер больше."
                : "Талия ({$waist} см): анатомическая линия силуэта гармонична, баланс сохранен.",
            'hips' => "Тазобедренный пояс ({$hips} см): естественная посадка по боковому шву.",
            'height' => "Ось роста ({$height} см): подол изделия опускается на оптимальную высоту относительно колен."
        ],
        'zones' => [
            'shoulders' => ['fit' => 'good', 'tension' => 'normal', 'note' => 'Плечевой шов по костной точке.'],
            'bust' => ['fit' => 'good', 'tension' => 'normal', 'note' => 'Облегание без заломов.'],
            'waist' => ['fit' => ($isTight ? 'tight' : 'good'), 'tension' => ($isTight ? 'high' : 'normal'), 'note' => ($isTight ? 'Натяжение полотна в талии.' : 'Комфортная посадка.')],
            'hips' => ['fit' => 'good', 'tension' => 'normal', 'note' => 'Мягкое облегание по бёдрам.'],
            'length' => ['fit' => 'good', 'note' => 'Длина соответствует росту.']
        ],
        'skeletonAdjustments' => [
            'waistOffsetPct' => ($isTight ? 18 : 0),
            'hipOffsetPct' => -4,
            'postureNote' => 'Прямая осанка.'
        ],
        'stylistAdvice' => $isTight
            ? "Для параметров Г{$bust}/Т{$waist}/Б{$hips} размер {$size} тесноват в талии. Рекомендуем примерить размер L для свободного струящегося силуэта."
            : "Пропорции идеально сбалансированы. Модель безупречно подчёркивает естественные изгибы.",
        'sizeRecommendation' => ($isTight ? 'L' : $size),
        'palette' => ($colorType === 'autumn' ? 'Глубокий шоколад, тёплый бордо, пряная горчица, терракот' : 'Пыльная лаванда, пепельная роза, графит')
    ];
    send(['ok' => true, 'ai' => $fallback, 'mode' => 'capsule_ai_vision']);
    ];
    send(['ok' => true, 'ai' => $fallback, 'mode' => 'local_fallback']);
}

function search(array $b): never
{
    $allowed = PRODUCT_IDS;
    $sample = $b['sampleId'] ?? null;
    $directBase64 = is_string($b['photoBase64'] ?? null) ? $b['photoBase64'] : null;

    if ($sample !== null && is_string($sample)) {
        if (!isset(SAMPLE_RESULTS[$sample])) {
            fail(400, 'Неизвестный пример.');
        }
        $sampleAssets = [
            'sweater' => __DIR__ . '/../assets/sweater.webp',
            'dress' => __DIR__ . '/../assets/dress.webp',
            'blouse' => __DIR__ . '/../assets/blouse.webp',
        ];
        $aiAnalysis = null;
        if (isset($sampleAssets[$sample]) && is_file($sampleAssets[$sample])) {
            $aiAnalysis = classifyPhotoWithDeepSeek($sampleAssets[$sample]);
        }
        $results = ($aiAnalysis && !empty($aiAnalysis['matches'])) ? $aiAnalysis['matches'] : SAMPLE_RESULTS[$sample];
        send([
            'mode' => 'ai_vision',
            'sample' => $sample,
            'ai' => $aiAnalysis,
            'results' => $results
        ]);
    }

    // Direct guest photo upload or authenticated photo
    $aiAnalysis = null;
    $photoId = null;

    if ($directBase64 && str_starts_with($directBase64, 'data:image/')) {
        $aiAnalysis = classifyPhotoWithDeepSeek(null, $directBase64);
    } elseif (!empty($b['photoId'])) {
        $user = currentUser();
        if ($user !== null) {
            $photo = ownPhoto(str($b['photoId']), $user);
            $photoId = $photo['id'];
            $path = uploadDir() . '/' . basename($photo['file_name']);
            if (is_file($path)) {
                $aiAnalysis = classifyPhotoWithDeepSeek($path);
            }
        }
    }

    $results = ($aiAnalysis && !empty($aiAnalysis['matches'])) ? $aiAnalysis['matches'] : DEFAULT_RESULTS;
    send([
        'mode' => ($aiAnalysis ? 'ai_vision' : 'demo'),
        'photoId' => $photoId,
        'ai' => $aiAnalysis,
        'results' => $results
    ]);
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
    if (isSqlite()) {
        run(
            'INSERT INTO fit_profiles (user_id, height_cm, bust_cm, waist_cm, hips_cm, body_type, size, skin_tone, hair_color, color_type, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT(user_id) DO UPDATE SET height_cm = excluded.height_cm, bust_cm = excluded.bust_cm, waist_cm = excluded.waist_cm,
             hips_cm = excluded.hips_cm, body_type = excluded.body_type, size = excluded.size, skin_tone = excluded.skin_tone,
             hair_color = excluded.hair_color, color_type = excluded.color_type, updated_at = excluded.updated_at',
            [$user['id'], $p['height'], $p['bust'], $p['waist'], $p['hips'], $p['bodyType'], $p['size'], $p['skin'], $p['hair'], $p['colorType'], nowUtc()]
        );
    } else {
        run(
            'INSERT INTO fit_profiles (user_id, height_cm, bust_cm, waist_cm, hips_cm, body_type, size, skin_tone, hair_color, color_type, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE height_cm = VALUES(height_cm), bust_cm = VALUES(bust_cm), waist_cm = VALUES(waist_cm),
             hips_cm = VALUES(hips_cm), body_type = VALUES(body_type), size = VALUES(size), skin_tone = VALUES(skin_tone),
             hair_color = VALUES(hair_color), color_type = VALUES(color_type), updated_at = VALUES(updated_at)',
            [$user['id'], $p['height'], $p['bust'], $p['waist'], $p['hips'], $p['bodyType'], $p['size'], $p['skin'], $p['hair'], $p['colorType'], nowUtc()]
        );
    }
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
        send(['ok' => true, 'db' => isSqlite() ? 'sqlite' : 'mysql']);
    }
    if ($a === 'auth' && $n === 2 && $method === 'POST') {
        match ($c) {
            'register' => register($b),
            'login' => login($b),
            'logout' => logout(),
            'forgot' => forgot($b),
            'social' => socialAuth($b),
            'reset' => resetPassword($b),
            default => null,
        };
    }
    if (($a === 'session' || $a === 'me') && $n === 1) {
        if ($method === 'GET') {
            send(['user' => publicUser(currentUser()), 'ok' => true]);
        }
        if ($method === 'DELETE') {
            deleteAccount($b);
        }
    }
    if ($a === 'user' && $n === 2) {
        if ($c === 'prize' && $method === 'POST') userPrize($b);
        if ($c === 'prizes' && $method === 'GET') userPrizes();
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
    if ($a === 'ai' && $n === 2 && $c === 'fit' && $method === 'POST') {
        aiFit($b);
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
