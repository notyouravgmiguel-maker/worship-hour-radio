<?php
/** Who is asking, and is the request really from our own pages? */
declare(strict_types=1);

require __DIR__ . '/db.php';

const COOKIE = 'worship_hour';
const DAYS = 30;

/** The JSON that was sent. Another site cannot send this type here without our permission, which it never gets. */
function sent(): array
{
    if (!in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['same-origin', 'none'], true)
        || stripos($_SERVER['CONTENT_TYPE'] ?? '', 'application/json') !== 0) {
        answer(403, ['error' => 'Please send this from our own site.']);
    }
    $body = json_decode((string) file_get_contents('php://input'), true);
    if (!is_array($body)) {
        answer(400, ['error' => 'This is not valid JSON.']);
    }
    return $body;
}

/** The admin who is signed in, or null. */
function admin(): ?array
{
    $token = $_COOKIE[COOKIE] ?? '';
    if (!is_string($token) || $token === '') {
        return null;
    }
    return run(
        'SELECT a.id, a.email FROM sessions s JOIN admins a ON a.id = s.admin_id WHERE s.token_hash = ? AND s.expires_at > NOW()',
        [hash('sha256', $token)]
    )->fetch() ?: null;
}

function admin_only(): void
{
    if (!admin()) {
        answer(401, ['error' => 'Please sign in.']);
    }
}

function set_cookie(string $token, int $expires): void
{
    setcookie(COOKIE, $token, [
        'expires' => $expires,
        'path' => '/',
        'secure' => ($_SERVER['HTTPS'] ?? 'off') !== 'off',
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
}

function sign_in(int $id): void
{
    $token = bin2hex(random_bytes(32));
    run('DELETE FROM sessions WHERE expires_at < NOW()');
    run('INSERT INTO sessions (token_hash, admin_id, expires_at) VALUES (?, ?, NOW() + INTERVAL ' . DAYS . ' DAY)', [hash('sha256', $token), $id]);
    set_cookie($token, time() + DAYS * 86400);
}
