<?php
/**
 * Signing up for the station's own events.
 *   POST {event, name, email, phone, people, coming}   say who comes. An email with a link to change it follows
 *   POST {token}                                       what that person answered
 *   POST {token, coming, people}                       change it
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';
require __DIR__ . '/mail.php';
require __DIR__ . '/push.php';

function people($value): int
{
    if (!is_int($value) || $value < 1 || $value > 20) {
        answer(400, ['error' => 'Please say how many people come, from 1 to 20.']);
    }
    return $value;
}

guarded(function () {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        header('Allow: POST');
        answer(405, ['error' => 'Use POST.']);
    }
    $body = sent();

    if (isset($body['token'])) {
        $find = fn() => run('SELECT g.name, g.people, g.coming, e.name AS event, e.date, e.place, e.date >= CURDATE() AS open FROM guests g JOIN events e ON e.id = g.event_id WHERE g.token = ?', [is_string($body['token']) ? $body['token'] : ''])->fetch();
        $guest = $find();
        if (!$guest) {
            answer(404, ['error' => 'This link does not work any more.']);
        }
        if (isset($body['coming'])) {
            if (!$guest['open']) {
                answer(409, ['error' => 'This event is over.']);
            }
            run('UPDATE guests SET coming = ?, people = ?, told = 0 WHERE token = ?', [(int) ($body['coming'] === true), people($body['people'] ?? null), $body['token']]);
            $guest = $find();
        }
        answer(200, $guest);
    }

    $text = fn(string $field) => is_string($body[$field] ?? null) && preg_match('//u', $body[$field]) ? trim($body[$field]) : '';
    [$name, $email, $phone] = [$text('name'), strtolower($text('email')), $text('phone')];
    if ($name === '' || iconv_strlen($name, 'UTF-8') > 100 || strlen($phone) > 40) {
        answer(400, ['error' => 'Please fill in your name.']);
    }
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 190 || ($body['leave_empty'] ?? '') !== '') {
        answer(400, ['error' => 'That email address does not look right.']);
    }
    $people = people($body['people'] ?? null);
    $event = run('SELECT id, name, date, place FROM events WHERE id = ? AND signup = 1 AND date >= CURDATE()', [is_int($body['event'] ?? null) ? $body['event'] : 0])->fetch();
    if (!$event) {
        answer(409, ['error' => 'You cannot sign up for this event any more.']);
    }
    if (too_many('guest', 30, 3600)) { // many phones can share one address
        answer(429, ['error' => 'Too many people signed up from your network. Please try again in an hour.']);
    }
    // Someone who is on the list already changes it with the link in their email: nobody else can answer for them
    $new = run(
        "INSERT IGNORE INTO guests (event_id, name, email, phone, people, coming, token, signed_at, emailed_at) VALUES (?, ?, ?, ?, ?, ?, ?, NOW(), '2000-01-01')",
        [$event['id'], $name, $email, $phone, $people, (int) (($body['coming'] ?? null) === true), bin2hex(random_bytes(16))]
    )->rowCount();
    if ($new) {
        queue_push('team', $event['name'], 'Someone answered. See who is coming.', "admin/#/events/{$event['id']}/guests");
    }
    // Once in ten minutes: nobody can use this to fill someone's inbox
    if (run('UPDATE guests SET emailed_at = NOW() WHERE event_id = ? AND email = ? AND emailed_at < NOW() - INTERVAL 10 MINUTE', [$event['id'], $email])->rowCount()) {
        $guest = run('SELECT name, people, coming, token FROM guests WHERE event_id = ? AND email = ?', [$event['id'], $email])->fetch();
        $when = day_in_words($event['date']) . ($event['place'] === '' ? '' : "\n{$event['place']}");
        [$subject, $said] = $guest['coming']
            ? ["You are on the list: {$event['name']}", 'We expect ' . ($guest['people'] === 1 ? 'you' : "{$guest['people']} people") . '. See you there!']
            : ["You cannot come: {$event['name']}", 'Thank you for telling us. We will miss you.'];
        queue_email('confirm', $email, $subject, "Hello {$guest['name']},\n\n$said\n\n$when\n\nDid your plans change, or was this not you? Press the button.", site_url() . "events/?me={$guest['token']}", 'Change my answer');
    }
    answer(200, ['ok' => true]);
});
