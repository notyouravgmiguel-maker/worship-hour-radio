<?php
/**
 * The email list: people who joined the waitlist, or the newsletter once the waitlist is off.
 *   POST {email}      join. Nothing is sent until they press the button in the first email
 *   POST {confirm}    that button
 *   POST {leave}      leave the list
 *   POST ?leave=...   the same, from the unsubscribe button in Gmail or Yahoo
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';
require __DIR__ . '/mail.php';

guarded(function () {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        answer(405, ['error' => 'Use POST.']);
    }
    $body = isset($_GET['leave']) ? ['leave' => $_GET['leave']] : sent();

    if (isset($body['leave'])) {
        run('DELETE FROM subscribers WHERE token = ?', [is_string($body['leave']) ? $body['leave'] : '']);
        answer(200, ['ok' => true]); // also when they had left already
    }
    if (isset($body['confirm'])) {
        $token = is_string($body['confirm']) ? $body['confirm'] : '';
        run('UPDATE subscribers SET confirmed_at = NOW() WHERE token = ? AND confirmed_at IS NULL', [$token]);
        if (!run('SELECT 1 FROM subscribers WHERE token = ?', [$token])->fetch()) {
            answer(404, ['error' => 'This link does not work any more. Please join again.']);
        }
        answer(200, ['ok' => true]);
    }

    if (run("SELECT COUNT(*) FROM words WHERE name IN ('feature.waitlist', 'feature.newsletter') AND value = 'off'")->fetchColumn() == 2 && site_is_open()) {
        answer(409, ['error' => 'Nobody can join right now.']);
    }
    $email = is_string($body['email'] ?? null) ? strtolower(trim($body['email'])) : '';
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 || ($body['leave_empty'] ?? '') !== '') {
        answer(400, ['error' => 'That email address does not look right.']);
    }
    if (too_many('waitlist', 20, 3600)) { // many phones can share one address
        answer(429, ['error' => 'Too many people joined from your network. Please try again in an hour.']);
    }
    run("INSERT IGNORE INTO subscribers (email, token, asked_at) VALUES (?, ?, '2000-01-01')", [$email, bin2hex(random_bytes(16))]);
    // Once in ten minutes: nobody can use this to fill someone's inbox
    if (run('UPDATE subscribers SET asked_at = NOW() WHERE email = ? AND asked_at < NOW() - INTERVAL 10 MINUTE', [$email])->rowCount()) {
        $person = run('SELECT token, confirmed_at FROM subscribers WHERE email = ?', [$email])->fetch();
        if ($person['confirmed_at'] === null) {
            queue_email('confirm', $email, 'Please confirm your email', "Someone, hopefully you, asked us to write to this address " . (site_is_open() ? 'when' : 'when Worship Hour Radio opens, and when') . " a new episode comes out, an event is coming or we have news.\n\nPress the button to join. If it was not you, do nothing and you will not hear from us again.", site_url() . "waitlist/?confirm={$person['token']}", 'Yes, add me');
        } else {
            queue_email('confirm', $email, 'You are already on the list', 'We will write as soon as there is something new.', site_is_open() ? site_url() . 'episodes/' : '', 'See the episodes');
        }
    }
    answer(200, ['ok' => true]); // the same for everyone: this page does not tell who is on the list
});
