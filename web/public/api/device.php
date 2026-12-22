<?php
/**
 * Phones and computers that want notifications.
 *   GET                                       our public key, which the browser needs to say yes
 *   POST {endpoint, keys: {p256dh, auth}}     tell this device about new episodes and events
 *   POST {..., team: true}                    tell it about messages and answers. Signed-in admins only
 *   POST {endpoint, off: true[, team: true]}  stop that
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';
require __DIR__ . '/push.php';

guarded(function () {
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        answer(200, ['key' => url64(raw_public(openssl_pkey_get_private(push_key())))]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        answer(405, ['error' => 'Use GET or POST.']);
    }
    $body = sent();
    $endpoint = $body['endpoint'] ?? null;
    if (!is_string($endpoint) || strlen($endpoint) > 1000 || !preg_match(PUSH_HOSTS, $endpoint)) {
        answer(400, ['error' => 'This browser cannot get our notifications.']);
    }
    $which = hash('sha256', $endpoint);
    $team = ($body['team'] ?? null) === true;
    $me = $team ? admin() : null;
    if (($body['off'] ?? null) === true) {
        run('UPDATE devices SET ' . ($team ? 'admin_id = NULL' : 'news = 0') . ' WHERE endpoint_hash = ?', [$which]);
        run('DELETE FROM devices WHERE news = 0 AND admin_id IS NULL');
        answer(200, ['ok' => true]);
    }
    if ($team && !$me) {
        answer(401, ['error' => 'Please sign in.']);
    }
    [$key, $auth] = [$body['keys']['p256dh'] ?? null, $body['keys']['auth'] ?? null];
    if (strlen(raw64($key)) !== 65 || raw64($key)[0] !== "\4" || strlen(raw64($auth)) !== 16) {
        answer(400, ['error' => 'This browser cannot get our notifications.']);
    }
    if (too_many('device', 30, 3600)) { // many phones can share one address
        answer(429, ['error' => 'Too many tries from your network. Please try again in an hour.']);
    }
    run(
        'INSERT INTO devices (endpoint, endpoint_hash, p256dh, auth, news, admin_id) VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE p256dh = VALUES(p256dh), auth = VALUES(auth), ' . ($team ? 'admin_id = VALUES(admin_id)' : 'news = 1'),
        [$endpoint, $which, $key, $auth, (int) !$team, $me['id'] ?? null]
    );
    answer(200, ['ok' => true]);
});
