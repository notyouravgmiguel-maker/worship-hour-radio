<?php
/**
 * Signing in.
 *   GET                                  who is signed in
 *   POST {email, password}               sign in
 *   POST {setup_code, email, password}   make an admin, or give one a new password. The code is in worship-hour.env.
 *   POST {invite, password}              choose a password with a link from someone on the team (see team.php)
 *   POST {sign_out: true}                sign out
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';

guarded(function () {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        $admin = admin();
        $admin ? answer(200, ['email' => $admin['email']]) : answer(401, ['error' => 'Please sign in.']);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        answer(405, ['error' => 'Use GET or POST.']);
    }
    $body = sent();

    if (($body['sign_out'] ?? false) === true) {
        run('DELETE FROM sessions WHERE token_hash = ?', [hash('sha256', (string) ($_COOKIE[COOKIE] ?? ''))]);
        set_cookie('', 1);
        answer(200, ['ok' => true]);
    }

    $password = $body['password'] ?? null;
    $invited = null;
    if (isset($body['invite'])) {
        if (too_many('sign in', 10, 900)) {
            answer(429, ['error' => 'Too many tries. Please wait 15 minutes.']);
        }
        $invited = is_string($body['invite']) ? run('SELECT email FROM admins WHERE invite_hash = ? AND invite_until > NOW()', [hash('sha256', $body['invite'])])->fetchColumn() : false;
        if (!$invited) {
            answer(403, ['error' => 'This link does not work any more. Ask for a new one.']);
        }
    }
    $email = $invited ?? $body['email'] ?? null;
    if (!is_string($email) || !is_string($password)) {
        answer(400, ['error' => 'Please fill in your email and password.']);
    }
    $email = strtolower(trim($email));
    if (!$invited && too_many('sign in', 10, 900)) {
        answer(429, ['error' => 'Too many tries. Please wait 15 minutes.']);
    }

    if ($invited || isset($body['setup_code'])) {
        $code = settings()['setup_code'] ?? '';
        if (!$invited && (strlen($code) < 16 || !is_string($body['setup_code']) || !hash_equals($code, $body['setup_code']))) {
            answer(403, ['error' => 'That setup code is not right.']);
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
            answer(400, ['error' => 'That email address does not look right.']);
        }
        // PHP's password hash ignores everything after 72 bytes
        if (strlen($password) < 10 || strlen($password) > 72) {
            answer(400, ['error' => 'Use a password of 10 to 72 characters.']);
        }
        run('INSERT INTO admins (email, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash), invite_hash = NULL, invite_until = NULL', [$email, password_hash($password, PASSWORD_DEFAULT)]);
        $id = run('SELECT id FROM admins WHERE email = ?', [$email])->fetchColumn();
        run('DELETE FROM sessions WHERE admin_id = ?', [$id]); // a new password signs out everywhere
        sign_in((int) $id);
        answer(200, ['email' => $email]);
    }

    $admin = run('SELECT id, password_hash FROM admins WHERE email = ?', [$email])->fetch();
    // An unknown address takes as long as a wrong password, so nobody can find out which addresses exist
    $hash = ($admin['password_hash'] ?? '') ?: password_hash('nobody', PASSWORD_DEFAULT);
    if (!password_verify($password, $hash) || ($admin['password_hash'] ?? '') === '') { // also who was invited but has no password yet
        answer(401, ['error' => 'That email or password is not right.']);
    }
    sign_in((int) $admin['id']);
    answer(200, ['email' => $email]);
});
