<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store, no-cache, must-revalidate, max-age=0');
header('Pragma: no-cache');
header('X-Content-Type-Options: nosniff');

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') {
    http_response_code(204);
    exit;
}

function sendJson(int $status, array $payload): never
{
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function readJsonBody(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || trim($raw) === '') {
        return [];
    }
    $decoded = json_decode($raw, true);
    if (!is_array($decoded)) {
        sendJson(400, ['ok' => false, 'error' => 'invalid_json']);
    }
    return $decoded;
}

function strTrunc(string $val, int $max): string
{
    if (function_exists('mb_substr')) {
        return mb_substr($val, 0, $max, 'UTF-8');
    }
    return substr($val, 0, $max);
}

function resolveDataDir(): string
{
    $envDir = trim((string)getenv('ESTELUX_DATA_DIR'));
    if ($envDir !== '') {
        if (!is_dir($envDir)) {
            @mkdir($envDir, 0750, true);
        }
        if (is_dir($envDir) && is_writable($envDir)) {
            return $envDir;
        }
    }

    $parentDir = dirname(__DIR__, 2) . '/estelux_data';
    if (!is_dir($parentDir)) {
        @mkdir($parentDir, 0750, true);
    }
    if (is_dir($parentDir) && is_writable($parentDir)) {
        return $parentDir;
    }

    $localDir = __DIR__ . '/data';
    if (!is_dir($localDir)) {
        @mkdir($localDir, 0750, true);
    }
    return $localDir;
}

function getDb(): PDO
{
    $dataDir = resolveDataDir();
    $dbPath = rtrim($dataDir, '/\\') . '/leads.sqlite';

    $pdo = new PDO('sqlite:' . $dbPath, null, null, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]);

    $pdo->exec('PRAGMA journal_mode = WAL;');
    $pdo->exec('PRAGMA busy_timeout = 5000;');

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS leads (
            id TEXT PRIMARY KEY,
            full_name TEXT NOT NULL,
            country_code TEXT NOT NULL DEFAULT \'\',
            phone TEXT NOT NULL,
            country TEXT NOT NULL,
            email TEXT NOT NULL DEFAULT \'\',
            service_value TEXT NOT NULL,
            timeline TEXT NOT NULL DEFAULT \'\',
            arrival_date TEXT NOT NULL DEFAULT \'\',
            message TEXT NOT NULL DEFAULT \'\',
            status TEXT NOT NULL DEFAULT \'new\',
            admin_notes TEXT NOT NULL DEFAULT \'\',
            created_at TEXT NOT NULL,
            lang_submitted TEXT NOT NULL DEFAULT \'en\'
        )'
    );

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS settings (
            key TEXT PRIMARY KEY,
            value TEXT NOT NULL
        )'
    );

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS admin_sessions (
            token_hash TEXT PRIMARY KEY,
            created_at INTEGER NOT NULL,
            expires_at INTEGER NOT NULL
        )'
    );

    $pdo->exec(
        'CREATE TABLE IF NOT EXISTS rate_limits (
            key TEXT PRIMARY KEY,
            count INTEGER NOT NULL,
            window_start INTEGER NOT NULL
        )'
    );

    return $pdo;
}

function getClientIp(): string
{
    $cfIp = trim((string)($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
    if ($cfIp !== '') {
        return $cfIp;
    }
    $xff = trim((string)($_SERVER['HTTP_X_FORWARDED_FOR'] ?? ''));
    if ($xff !== '') {
        $parts = explode(',', $xff);
        $first = trim($parts[0]);
        if ($first !== '') {
            return $first;
        }
    }
    return trim((string)($_SERVER['REMOTE_ADDR'] ?? 'unknown'));
}

function rateLimitKey(string $bucket): string
{
    return hash('sha256', $bucket . '|' . getClientIp());
}

function checkRateLimit(PDO $pdo, string $bucket, int $limit, int $windowSeconds): void
{
    $key = rateLimitKey($bucket);
    $now = time();

    $stmt = $pdo->prepare('SELECT count, window_start FROM rate_limits WHERE key = :key');
    $stmt->execute([':key' => $key]);
    $row = $stmt->fetch();

    if (!$row) {
        return;
    }

    $windowStart = (int)$row['window_start'];
    $count = (int)$row['count'];

    if ($now - $windowStart >= $windowSeconds) {
        $del = $pdo->prepare('DELETE FROM rate_limits WHERE key = :key');
        $del->execute([':key' => $key]);
        return;
    }

    if ($count >= $limit) {
        sendJson(429, ['ok' => false, 'error' => 'rate_limited']);
    }
}

function incrementRateLimit(PDO $pdo, string $bucket, int $windowSeconds): void
{
    $key = rateLimitKey($bucket);
    $now = time();

    $stmt = $pdo->prepare('SELECT count, window_start FROM rate_limits WHERE key = :key');
    $stmt->execute([':key' => $key]);
    $row = $stmt->fetch();

    if (!$row || ($now - (int)$row['window_start'] >= $windowSeconds)) {
        $upsert = $pdo->prepare(
            'INSERT INTO rate_limits (key, count, window_start) VALUES (:key, 1, :ws)
             ON CONFLICT(key) DO UPDATE SET count = 1, window_start = :ws'
        );
        $upsert->execute([':key' => $key, ':ws' => $now]);
        return;
    }

    $upd = $pdo->prepare('UPDATE rate_limits SET count = count + 1 WHERE key = :key');
    $upd->execute([':key' => $key]);
}

function getAdminToken(): string
{
    $custom = trim((string)($_SERVER['HTTP_X_ADMIN_TOKEN'] ?? ''));
    if ($custom !== '') {
        return $custom;
    }

    $auth = trim((string)($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? ''));
    if ($auth === '' && function_exists('apache_request_headers')) {
        $headers = apache_request_headers();
        if (is_array($headers)) {
            foreach ($headers as $name => $val) {
                if (strcasecmp((string)$name, 'X-Admin-Token') === 0 && trim((string)$val) !== '') {
                    return trim((string)$val);
                }
                if (strcasecmp((string)$name, 'Authorization') === 0 && trim((string)$val) !== '') {
                    $auth = trim((string)$val);
                }
            }
        }
    }

    if (stripos($auth, 'Bearer ') === 0) {
        return trim(substr($auth, 7));
    }

    return '';
}

function requireAuth(PDO $pdo): string
{
    $now = time();
    $cleanup = $pdo->prepare('DELETE FROM admin_sessions WHERE expires_at < :now');
    $cleanup->execute([':now' => $now]);

    $token = getAdminToken();
    if ($token === '') {
        sendJson(401, ['ok' => false, 'error' => 'unauthorized']);
    }

    $tokenHash = hash('sha256', $token);
    $stmt = $pdo->prepare('SELECT token_hash, expires_at FROM admin_sessions WHERE token_hash = :th');
    $stmt->execute([':th' => $tokenHash]);
    $row = $stmt->fetch();

    if (!$row || (int)$row['expires_at'] < $now) {
        sendJson(401, ['ok' => false, 'error' => 'unauthorized']);
    }

    return $tokenHash;
}

function mapLeadRow(array $row): array
{
    $lead = [
        'id' => (string)$row['id'],
        'fullName' => (string)$row['full_name'],
        'countryCode' => (string)$row['country_code'],
        'phone' => (string)$row['phone'],
        'country' => (string)$row['country'],
        'email' => (string)$row['email'],
        'serviceValue' => (string)$row['service_value'],
        'message' => (string)$row['message'],
        'status' => (string)$row['status'],
        'adminNotes' => (string)$row['admin_notes'],
        'createdAt' => (string)$row['created_at'],
        'langSubmitted' => in_array((string)$row['lang_submitted'], ['ar', 'de'], true)
            ? (string)$row['lang_submitted']
            : 'en',
    ];

    if ((string)$row['timeline'] !== '') {
        $lead['timeline'] = (string)$row['timeline'];
    }
    if ((string)$row['arrival_date'] !== '') {
        $lead['arrivalDate'] = (string)$row['arrival_date'];
    }

    return $lead;
}

try {
    $pdo = getDb();
    $action = trim((string)($_GET['action'] ?? ''));

    if ($action === '') {
        if ($method === 'GET') {
            $action = 'list';
        } elseif ($method === 'POST') {
            $action = 'create';
        } elseif ($method === 'PATCH') {
            $action = 'update';
        } elseif ($method === 'DELETE') {
            $action = 'delete';
        }
    }

    // 1. Auth configuration status (public)
    if ($action === 'auth-status' && $method === 'GET') {
        $stmt = $pdo->prepare("SELECT value FROM settings WHERE key = 'admin_pin_hash'");
        $stmt->execute();
        $row = $stmt->fetch();
        $envPin = trim((string)getenv('ESTELUX_ADMIN_PIN'));
        $configured = ($row !== false && trim((string)$row['value']) !== '') || ($envPin !== '');
        sendJson(200, ['ok' => true, 'configured' => $configured]);
    }

    // 2. Admin login
    if ($action === 'login' && $method === 'POST') {
        checkRateLimit($pdo, 'login_fail', 12, 900);
        $body = readJsonBody();
        $pin = trim((string)($body['pin'] ?? ''));
        if (strlen($pin) < 4) {
            sendJson(400, ['ok' => false, 'error' => 'invalid_pin']);
        }

        $stmt = $pdo->prepare("SELECT value FROM settings WHERE key = 'admin_pin_hash'");
        $stmt->execute();
        $row = $stmt->fetch();

        if (!$row || trim((string)$row['value']) === '') {
            $envPin = trim((string)getenv('ESTELUX_ADMIN_PIN'));
            if ($envPin !== '' && !hash_equals($envPin, $pin)) {
                incrementRateLimit($pdo, 'login_fail', 900);
                sendJson(401, ['ok' => false, 'error' => 'invalid_pin']);
            }
            $hash = password_hash($pin, PASSWORD_DEFAULT);
            $ins = $pdo->prepare(
                "INSERT INTO settings (key, value) VALUES ('admin_pin_hash', :val)
                 ON CONFLICT(key) DO UPDATE SET value = :val"
            );
            $ins->execute([':val' => $hash]);
        } else {
            if (!password_verify($pin, (string)$row['value'])) {
                incrementRateLimit($pdo, 'login_fail', 900);
                sendJson(401, ['ok' => false, 'error' => 'invalid_pin']);
            }
        }

        $token = bin2hex(random_bytes(32));
        $tokenHash = hash('sha256', $token);
        $now = time();
        $expiresAt = $now + 604800; // 7 days

        $sess = $pdo->prepare(
            'INSERT INTO admin_sessions (token_hash, created_at, expires_at) VALUES (:th, :ca, :ea)'
        );
        $sess->execute([':th' => $tokenHash, ':ca' => $now, ':ea' => $expiresAt]);

        sendJson(200, ['ok' => true, 'token' => $token]);
    }

    // 3. Admin logout
    if ($action === 'logout' && $method === 'POST') {
        $token = getAdminToken();
        if ($token !== '') {
            $del = $pdo->prepare('DELETE FROM admin_sessions WHERE token_hash = :th');
            $del->execute([':th' => hash('sha256', $token)]);
        }
        sendJson(200, ['ok' => true]);
    }

    // 4. Change PIN (invalidates other devices' sessions)
    if ($action === 'change-pin' && $method === 'POST') {
        $currentTokenHash = requireAuth($pdo);
        $body = readJsonBody();
        $currentPin = trim((string)($body['currentPin'] ?? ''));
        $newPin = trim((string)($body['newPin'] ?? ''));

        $stmt = $pdo->prepare("SELECT value FROM settings WHERE key = 'admin_pin_hash'");
        $stmt->execute();
        $row = $stmt->fetch();

        if (!$row || !password_verify($currentPin, (string)$row['value'])) {
            sendJson(400, ['ok' => false, 'error' => 'invalid_current_pin']);
        }

        if (strlen($newPin) < 4) {
            sendJson(400, ['ok' => false, 'error' => 'pin_too_short']);
        }

        $newHash = password_hash($newPin, PASSWORD_DEFAULT);
        $upd = $pdo->prepare(
            "INSERT INTO settings (key, value) VALUES ('admin_pin_hash', :val)
             ON CONFLICT(key) DO UPDATE SET value = :val"
        );
        $upd->execute([':val' => $newHash]);

        $invalidateOthers = $pdo->prepare('DELETE FROM admin_sessions WHERE token_hash != :cur');
        $invalidateOthers->execute([':cur' => $currentTokenHash]);

        sendJson(200, ['ok' => true]);
    }

    // 5. Public consultation form submission
    if ($action === 'create' && $method === 'POST') {
        checkRateLimit($pdo, 'lead_create', 25, 900);
        incrementRateLimit($pdo, 'lead_create', 900);

        $body = readJsonBody();
        $fullName = strTrunc(trim((string)($body['fullName'] ?? '')), 200);
        $countryCode = strTrunc(trim((string)($body['countryCode'] ?? '')), 16);
        $phone = strTrunc(trim((string)($body['phone'] ?? '')), 40);
        $country = strTrunc(trim((string)($body['country'] ?? '')), 120);
        $email = strTrunc(trim((string)($body['email'] ?? '')), 200);
        $serviceValue = strTrunc(trim((string)($body['serviceValue'] ?? '')), 80);
        $timeline = strTrunc(trim((string)($body['timeline'] ?? '')), 80);
        $arrivalDate = strTrunc(trim((string)($body['arrivalDate'] ?? '')), 40);
        $message = strTrunc(trim((string)($body['message'] ?? '')), 4000);
        $rawLang = (string)($body['langSubmitted'] ?? '');
        $langSubmitted = in_array($rawLang, ['ar', 'de'], true) ? $rawLang : 'en';

        $phoneDigits = preg_replace('/\D/', '', $phone) ?? '';
        if ($fullName === '' || strlen($phoneDigits) < 6 || strlen($phoneDigits) > 15 || $country === '' || $serviceValue === '') {
            sendJson(400, ['ok' => false, 'error' => 'validation_failed']);
        }

        if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL) === false) {
            sendJson(400, ['ok' => false, 'error' => 'invalid_email']);
        }

        $id = 'lead-' . (string)round(microtime(true) * 1000) . '-' . bin2hex(random_bytes(3));
        $createdAt = gmdate('c');

        $ins = $pdo->prepare(
            'INSERT INTO leads (
                id, full_name, country_code, phone, country, email,
                service_value, timeline, arrival_date, message,
                status, admin_notes, created_at, lang_submitted
            ) VALUES (
                :id, :full_name, :country_code, :phone, :country, :email,
                :service_value, :timeline, :arrival_date, :message,
                :status, :admin_notes, :created_at, :lang_submitted
            )'
        );
        $ins->execute([
            ':id' => $id,
            ':full_name' => $fullName,
            ':country_code' => $countryCode,
            ':phone' => $phone,
            ':country' => $country,
            ':email' => $email,
            ':service_value' => $serviceValue,
            ':timeline' => $timeline,
            ':arrival_date' => $arrivalDate,
            ':message' => $message,
            ':status' => 'new',
            ':admin_notes' => '',
            ':created_at' => $createdAt,
            ':lang_submitted' => $langSubmitted,
        ]);

        $sel = $pdo->prepare('SELECT * FROM leads WHERE id = :id');
        $sel->execute([':id' => $id]);
        $created = $sel->fetch();

        sendJson(201, ['ok' => true, 'lead' => mapLeadRow($created)]);
    }

    // 6. List all leads (admin)
    if ($action === 'list' && $method === 'GET') {
        requireAuth($pdo);
        $stmt = $pdo->query('SELECT * FROM leads ORDER BY created_at DESC');
        $rows = $stmt->fetchAll();
        sendJson(200, ['ok' => true, 'leads' => array_map('mapLeadRow', $rows)]);
    }

    // 7. Update lead status or notes (admin)
    if ($action === 'update' && ($method === 'POST' || $method === 'PATCH')) {
        requireAuth($pdo);
        $body = readJsonBody();
        $id = trim((string)($body['id'] ?? ''));
        if ($id === '') {
            sendJson(400, ['ok' => false, 'error' => 'missing_id']);
        }

        $sel = $pdo->prepare('SELECT * FROM leads WHERE id = :id');
        $sel->execute([':id' => $id]);
        $existing = $sel->fetch();
        if (!$existing) {
            sendJson(404, ['ok' => false, 'error' => 'not_found']);
        }

        $updates = [];
        $params = [':id' => $id];

        if (array_key_exists('status', $body)) {
            $status = (string)$body['status'];
            if (!in_array($status, ['new', 'contacted', 'booked', 'archived'], true)) {
                sendJson(400, ['ok' => false, 'error' => 'invalid_status']);
            }
            $updates[] = 'status = :status';
            $params[':status'] = $status;
        }

        if (array_key_exists('adminNotes', $body)) {
            $notes = strTrunc((string)$body['adminNotes'], 5000);
            $updates[] = 'admin_notes = :admin_notes';
            $params[':admin_notes'] = $notes;
        }

        if ($updates !== []) {
            $sql = 'UPDATE leads SET ' . implode(', ', $updates) . ' WHERE id = :id';
            $upd = $pdo->prepare($sql);
            $upd->execute($params);
        }

        $sel->execute([':id' => $id]);
        $updated = $sel->fetch();
        sendJson(200, ['ok' => true, 'lead' => mapLeadRow($updated)]);
    }

    // 8. Delete lead permanently (admin)
    if ($action === 'delete' && ($method === 'POST' || $method === 'DELETE')) {
        requireAuth($pdo);
        $body = readJsonBody();
        $id = trim((string)($body['id'] ?? $_GET['id'] ?? ''));
        if ($id === '') {
            sendJson(400, ['ok' => false, 'error' => 'missing_id']);
        }

        $del = $pdo->prepare('DELETE FROM leads WHERE id = :id');
        $del->execute([':id' => $id]);

        sendJson(200, [
            'ok' => true,
            'deletedId' => $id,
            'deletedCount' => $del->rowCount(),
        ]);
    }

    sendJson(400, ['ok' => false, 'error' => 'invalid_action']);
} catch (Throwable $e) {
    sendJson(500, ['ok' => false, 'error' => 'server_error']);
}
