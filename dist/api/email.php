<?php
/**
 * The email settings in the admin. Signed-in admins only. Keys and passwords go in and never come out again.
 * They are kept in worship-hour-forms/email.json, out of reach from the web and out of the backups.
 *   GET               what is set up
 *   POST {...}        change what is sent: mail_from, resend_key, gmail_user, gmail_password,
 *                     smtp_host, smtp_port, smtp_user, smtp_password, notify. '' removes one.
 *                     And which to try first: quick_first, news_first, each Resend, Gmail or Mailbox
 *   POST {"test": true}   send a test to the admin who asks
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';
require __DIR__ . '/mail.php';

function state(): array
{
    $s = email_settings();
    $ran = @filemtime(data_folder() . '/mail-ran.txt');
    return [
        'mail_from' => $s['mail_from'], 'has_resend_key' => $s['resend_key'] !== '',
        'gmail_user' => $s['gmail_user'], 'has_gmail_password' => $s['gmail_password'] !== '',
        'smtp_host' => $s['smtp_host'], 'smtp_port' => (string) $s['smtp_port'], 'smtp_user' => $s['smtp_user'], 'has_smtp_password' => $s['smtp_password'] !== '',
        'notify' => array_values(array_filter(preg_split('/\s+/', (string) @file_get_contents(data_folder() . '/notify.txt')))),
        'senders' => array_keys(senders()),
        'quick_first' => $s['quick_first'], 'news_first' => $s['news_first'],
        'ran' => $ran ? time() - $ran : null, // seconds since the cron job was here
        'command' => '/usr/local/bin/php ' . str_replace('\\', '/', __DIR__) . '/send-mail.php',
    ];
}

guarded(function () {
    $admin = admin();
    if (!$admin) {
        answer(401, ['error' => 'Please sign in.']);
    }
    if ($_SERVER['REQUEST_METHOD'] === 'GET') {
        answer(200, state());
    }
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        answer(405, ['error' => 'Use GET or POST.']);
    }
    $body = sent();
    umask(0077);

    if (($body['test'] ?? null) === true) {
        if (too_many('email test', 10, 3600)) {
            answer(429, ['error' => 'That is enough tests for now. Please try again in an hour.']);
        }
        $tests = [];
        foreach (array_keys(senders()) as $name) {
            try {
                send_email(['address' => $admin['email'], 'subject' => "Test through $name", 'body' => 'It works. Your emails can go out.', 'link' => site_url(), 'button' => 'Open the site', 'picture' => site_url() . 'share.jpg'], $name);
                $tests[] = ['name' => $name, 'error' => ''];
            } catch (RuntimeException $e) {
                $tests[] = ['name' => $name, 'error' => $e->getMessage()];
            }
        }
        answer(200, ['to' => $admin['email'], 'tests' => $tests]);
    }

    $new = [];
    foreach (['mail_from', 'resend_key', 'gmail_user', 'gmail_password', 'smtp_host', 'smtp_port', 'smtp_user'] as $field) {
        if (isset($body[$field])) {
            $new[$field] = is_string($body[$field]) ? preg_replace('/\s+/', '', $body[$field]) : '?';
        }
    }
    if (isset($body['smtp_password'])) { // this one may have spaces in it
        $new['smtp_password'] = is_string($body['smtp_password']) && strlen($body['smtp_password']) <= 200 && !preg_match('/[\r\n\0]/', $body['smtp_password']) ? $body['smtp_password'] : '';
    }
    $wrong = fn(string $field, bool $good) => ($new[$field] ?? '') !== '' && !$good;
    foreach (['mail_from', 'gmail_user', 'smtp_user'] as $field) {
        if ($wrong($field, (bool) filter_var($new[$field] ?? '', FILTER_VALIDATE_EMAIL))) {
            answer(400, ['error' => 'That email address does not look right.']);
        }
    }
    if ($wrong('mail_from', !preg_match('/@(gmail|googlemail|yahoo|outlook|hotmail)\./i', $new['mail_from'] ?? ''))) {
        answer(400, ['error' => 'Resend needs an address at your own website, such as hello@yourname.com. For a Gmail address, use the Gmail part.']);
    }
    if ($wrong('resend_key', (bool) preg_match('/^re_\w{5,200}$/D', $new['resend_key'] ?? ''))) {
        answer(400, ['error' => 'A Resend key starts with re_']);
    }
    if ($wrong('gmail_password', (bool) preg_match('/^[a-z]{16}$/D', $new['gmail_password'] ?? ''))) {
        answer(400, ['error' => 'This has to be the app password from Google: 16 letters. Your normal Gmail password does not work here.']);
    }
    if ($wrong('smtp_host', strpos($new['smtp_host'] ?? '', '.') && filter_var($new['smtp_host'], FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME))) {
        answer(400, ['error' => 'The mail server looks like mail.yourname.com.']);
    }
    if (isset($new['smtp_port']) && !in_array($new['smtp_port'], ['465', '587'], true)) {
        answer(400, ['error' => 'Choose 465 or 587.']);
    }
    foreach (['quick_first', 'news_first'] as $field) {
        if (isset($body[$field])) {
            if (!in_array($body[$field], ['Resend', 'Gmail', 'Mailbox'], true)) {
                answer(400, ['error' => 'Choose who goes first.']);
            }
            $new[$field] = $body[$field];
        }
    }
    if (isset($body['notify'])) {
        $notify = is_array($body['notify']) ? $body['notify'] : [''];
        foreach ($notify as $address) {
            if (!is_string($address) || !filter_var($address, FILTER_VALIDATE_EMAIL)) {
                answer(400, ['error' => 'One of the team’s email addresses does not look right.']);
            }
        }
        if (file_put_contents(data_folder() . '/notify.txt', implode("\n", $notify) . "\n", LOCK_EX) === false) {
            throw new RuntimeException('Could not write notify.txt');
        }
    }
    if ($new) {
        $file = data_folder() . '/email.json';
        $saved = json_decode((string) @file_get_contents($file), true);
        if (file_put_contents($file, json_encode($new + (is_array($saved) ? $saved : [])), LOCK_EX) === false) {
            throw new RuntimeException('Could not write email.json');
        }
        chmod($file, 0600);
    }
    answer(200, state());
});
