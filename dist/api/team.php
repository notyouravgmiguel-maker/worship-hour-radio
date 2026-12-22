<?php
/**
 * Who can sign in to the admin. Signed-in admins only: everyone here can do the same.
 *   GET                         the admins
 *   POST {email}                invite someone. Answers with a link that works once, for seven days
 *   POST {id, link: true}       a new link, also for who forgot their password. The old password works until it is used
 *   POST {id, delete: true}     take someone off. Not yourself, so there is always one left
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';
require __DIR__ . '/mail.php';

function admins(int $me): array
{
    $rows = run("SELECT id, email, password_hash <> '' AS joined FROM admins ORDER BY id")->fetchAll();
    return array_map(fn($a) => ['id' => $a['id'], 'email' => $a['email'], 'joined' => (bool) $a['joined'], 'me' => $a['id'] === $me], $rows);
}

guarded(function () {
    $me = admin();
    if (!$me) {
        answer(401, ['error' => 'Please sign in.']);
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        answer(200, ['admins' => admins($me['id'])]);
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        answer(405, ['error' => 'Use GET or POST.']);
    }
    $body = sent();
    if (isset($body['id'])) {
        $them = run('SELECT id, email FROM admins WHERE id = ?', [is_int($body['id']) ? $body['id'] : 0])->fetch();
        if (!$them) {
            answer(404, ['error' => 'This person is not on the team any more.']);
        }
        if (($body['delete'] ?? null) === true) {
            if ($them['id'] === $me['id']) {
                answer(400, ['error' => 'You cannot take yourself off. Ask someone else on the team.']);
            }
            run('DELETE FROM admins WHERE id = ?', [$them['id']]); // signs them out too
            answer(200, ['admins' => admins($me['id'])]);
        }
        if (($body['link'] ?? null) !== true) {
            answer(400, ['error' => 'There is nothing to save.']);
        }
    } else {
        $email = is_string($body['email'] ?? null) ? strtolower(trim($body['email'])) : '';
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190) {
            answer(400, ['error' => 'That email address does not look right.']);
        }
        if (run('SELECT 1 FROM admins WHERE email = ?', [$email])->fetch()) {
            answer(409, ['error' => 'This person is on the team already. You can give them a new link below.']);
        }
        run("INSERT INTO admins (email, password_hash) VALUES (?, '')", [$email]);
        $them = ['id' => (int) db()->lastInsertId(), 'email' => $email];
    }
    $token = bin2hex(random_bytes(32));
    run('UPDATE admins SET invite_hash = ?, invite_until = NOW() + INTERVAL 7 DAY WHERE id = ?', [hash('sha256', $token), $them['id']]);
    $link = site_url() . "admin/#invite=$token"; // after the #, so it stays out of the server's logs
    $emailed = senders() !== [];
    if ($emailed) {
        queue_email('confirm', $them['email'], 'Your way into the Worship Hour admin', "{$me['email']} gave you this link. Press the button and choose a password. It works once, for seven days.\n\nWere you not expecting this? Then do nothing.", $link, 'Choose my password');
    }
    answer(200, ['admins' => admins($me['id']), 'link' => $link, 'email' => $them['email'], 'emailed' => $emailed]);
});
