<?php
/**
 * Emails. Every one waits in the emails table until send-mail.php, a cron job, sends it, with PHPMailer
 * through Resend, Gmail or any other mailbox: which one goes first is set for each kind in the admin. The others help when that one is not reachable or over its daily limit.
 */
declare(strict_types=1);

require_once __DIR__ . '/db.php';
require_once __DIR__ . '/phpmailer/Exception.php';
require_once __DIR__ . '/phpmailer/SMTP.php';
require_once __DIR__ . '/phpmailer/PHPMailer.php';

use PHPMailer\PHPMailer\PHPMailer;

const TRIES = 8; // each wait is twice the one before: about five days in all

/** What was filled in under Email in the admin; what is empty there comes from worship-hour.env */
function email_settings(): array
{
    $saved = json_decode((string) @file_get_contents(data_folder() . '/email.json'), true);
    return array_filter(is_array($saved) ? $saved : []) + settings() + ['resend_key' => '', 'resend_port' => '465', 'mail_from' => '', 'gmail_user' => '', 'gmail_password' => '', 'smtp_host' => '', 'smtp_port' => '465', 'smtp_user' => '', 'smtp_password' => '', 'quick_first' => 'Resend', 'news_first' => 'Resend'];
}

/** The ones that are set up, the one to try first in front: name => [server, port, user, password, from] */
function senders(string $kind = ''): array
{
    $s = email_settings();
    $senders = [];
    if ($s['resend_key'] !== '' && $s['mail_from'] !== '') {
        $senders['Resend'] = ['smtp.resend.com', (int) $s['resend_port'], 'resend', $s['resend_key'], $s['mail_from']];
    }
    if ($s['gmail_user'] !== '' && $s['gmail_password'] !== '') {
        // Google shows the app password with spaces in it
        $senders['Gmail'] = ['smtp.gmail.com', 465, $s['gmail_user'], str_replace(' ', '', $s['gmail_password']), $s['gmail_user']];
    }
    if ($s['smtp_host'] !== '' && $s['smtp_user'] !== '' && $s['smtp_password'] !== '') {
        $senders['Mailbox'] = [$s['smtp_host'], (int) $s['smtp_port'], $s['smtp_user'], $s['smtp_password'], $s['smtp_user']];
    }
    $first = $s[$kind === 'news' ? 'news_first' : 'quick_first'];
    return isset($senders[$first]) ? [$first => $senders[$first]] + $senders : $senders;
}

/** @param string $kind confirm (someone waits for it), team or news, sent in that order */
function queue_email(string $kind, string $address, string $subject, string $body, string $link = '', string $button = '', string $picture = ''): void
{
    run('INSERT INTO emails (kind, address, subject, body, link, button, picture) VALUES (?, ?, ?, ?, ?, ?, ?)', [$kind, $address, $subject, $body, $link, $button, $picture]);
}

/** Everyone who runs the station: the admins, and the addresses in worship-hour-forms/notify.txt, one on each line */
function team(): array
{
    $more = preg_split('/\s+/', (string) @file_get_contents(data_folder() . '/notify.txt'));
    $all = array_map('strtolower', array_merge(run("SELECT email FROM admins WHERE password_hash <> ''")->fetchAll(PDO::FETCH_COLUMN), $more));
    return array_values(array_unique(array_filter($all, fn($address) => filter_var($address, FILTER_VALIDATE_EMAIL))));
}

/** Where else to find us, as filled in under Our station and Podcast: name => address */
function social_links(): array
{
    static $links;
    if ($links === null) {
        $site = run('SELECT whatsapp_channel, instagram, facebook, tiktok, youtube, spotify, applepodcasts, amazonmusic FROM site')->fetch();
        $names = ['WhatsApp', 'Instagram', 'Facebook', 'TikTok', 'YouTube', 'Spotify', 'Apple Podcasts', 'Amazon Music'];
        $links = array_filter(array_combine($names, array_values($site)));
    }
    return $links;
}

function email_html(array $mail, string $leave): string
{
    static $colours;
    $colours = $colours ?? run("SELECT name, value FROM words WHERE name IN ('look.main', 'look.dark') AND value <> ''")->fetchAll(PDO::FETCH_KEY_PAIR) + ['look.main' => '#f4b613', 'look.dark' => '#0c1424'];
    [$main, $dark] = [$colours['look.main'], $colours['look.dark']];
    $safe = fn(string $text) => htmlspecialchars($text, ENT_QUOTES);
    $body = implode('', array_map(fn($p) => '<p style="margin:0 0 16px">' . nl2br($safe($p)) . '</p>', paragraphs($mail['body'])));
    if ($mail['link'] !== '') {
        $body .= '<p style="margin:24px 0"><a href="' . $safe($mail['link']) . '" style="display:inline-block;background:' . $main . ';color:' . $dark . ';font-weight:bold;text-decoration:none;padding:14px 24px;border-radius:999px">' . $safe($mail['button']) . '</a></p>';
    }
    // Like the preview of a link in WhatsApp: a big picture that leads to the page
    $picture = ($mail['picture'] ?? '') === '' ? '' : '<a href="' . $safe($mail['link']) . '"><img src="' . $safe($mail['picture']) . '" alt="' . $safe($mail['button']) . '" width="560" style="display:block;width:100%;height:auto;border:0"></a>';
    // What the inbox shows next to the subject
    $peek = '<div style="display:none;max-height:0;overflow:hidden">' . $safe((string) iconv_substr(preg_replace('/\s+/', ' ', $mail['body']), 0, 150, 'UTF-8')) . '</div>';
    $social = implode(' &nbsp;•&nbsp; ', array_map(fn($name, $url) => '<a href="' . $safe($url) . '" style="color:#0c1424;font-weight:bold">' . $name . '</a>', array_keys(social_links()), social_links()));
    $foot = ($social === '' ? '' : "$social<br><br>") . 'Worship Hour Radio, Ondo State, Nigeria' . ($leave === '' ? '' : '<br>You get this because you joined our email list. <a href="' . $safe($leave) . '" style="color:#4a5568">Leave the list</a>');
    return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body style="margin:0;background:#eef1f6;padding:24px 12px;font:16px/1.5 Arial,sans-serif;color:#0c1424">' . $peek
        . '<div style="max-width:560px;margin:0 auto;background:#fff;border-radius:16px;overflow:hidden">'
        . '<div style="background:' . $dark . ';color:' . $main . ';font-size:20px;font-weight:bold;padding:20px 24px">Worship Hour Radio</div>' . $picture
        . '<div style="padding:24px"><h1 style="font-size:24px;line-height:1.25;margin:0 0 16px">' . $safe($mail['subject']) . "</h1>$body</div></div>"
        . '<p style="max-width:560px;margin:16px auto;text-align:center;font-size:14px;color:#4a5568">' . $foot . '</p></body></html>';
}

/** Sends one now and says who took it. Throws when nobody did. */
function send_email(array $mail, ?string $only = null): string
{
    static $open = [], $down = [];
    $leave = ($mail['token'] ?? '') === '' ? '' : site_url() . 'waitlist/?leave=' . $mail['token'];
    $problems = [];
    foreach (senders($mail['kind'] ?? '') as $name => [$server, $port, $user, $password, $from]) {
        if ($only !== null && $only !== $name) {
            continue;
        }
        if (isset($down[$name])) { // no more waiting for it in this run
            $problems[] = $down[$name];
            continue;
        }
        if (!isset($open[$name])) {
            $new = new PHPMailer(true);
            $new->isSMTP();
            $new->SMTPAuth = true;
            $new->SMTPKeepAlive = true;
            $new->Timeout = 15;
            $new->CharSet = 'UTF-8';
            [$new->Host, $new->Port, $new->Username, $new->Password] = [$server, $port, $user, $password];
            $new->SMTPSecure = $port === 587 ? PHPMailer::ENCRYPTION_STARTTLS : PHPMailer::ENCRYPTION_SMTPS; // never without
            if ($test = getenv('WORSHIP_SMTP')) { // the pretend mail server of the tests
                [$new->Host, $new->Port] = [strtok($test, ':'), (int) strtok(':')];
                [$new->SMTPSecure, $new->SMTPAutoTLS] = ['', false];
            }
            $open[$name] = $new;
        }
        $mailer = $open[$name];
        try {
            $mailer->clearAllRecipients();
            $mailer->clearReplyTos();
            $mailer->clearCustomHeaders();
            $mailer->setFrom($from, 'Worship Hour Radio');
            if (($mail['reply_to'] ?? '') !== '') {
                $mailer->addReplyTo($mail['reply_to']);
            }
            $mailer->addAddress($mail['address']);
            $mailer->Subject = $mail['subject'];
            $mailer->isHTML(true);
            $mailer->Priority = ($mail['kind'] ?? '') === 'team' ? 1 : null; // marked as important in the inbox
            $mailer->Body = email_html($mail, $leave);
            $mailer->AltBody = $mail['body'] . ($mail['link'] === '' ? '' : "\n\n{$mail['button']}: {$mail['link']}") . "\n\nWorship Hour Radio" . ($leave === '' ? '' : "\nLeave the list: $leave");
            if ($leave !== '') { // the unsubscribe button of Gmail and Yahoo
                $mailer->addCustomHeader('List-Unsubscribe', '<' . site_url() . "api/waitlist.php?leave={$mail['token']}>");
                $mailer->addCustomHeader('List-Unsubscribe-Post', 'List-Unsubscribe=One-Click');
            }
            if (isset($mail['id'])) { // Resend drops a second one with the same key
                $mailer->addCustomHeader('Resend-Idempotency-Key', 'worship-hour-' . md5("{$mail['id']} {$mail['created_at']} {$mail['address']}"));
            }
            $mailer->send();
            return $name;
        } catch (Throwable $e) {
            $problems[] = "$name: " . trim($e->getMessage());
            if (!$mailer->getSMTPInstance()->connected()) { // not reachable, or the password is wrong
                $down[$name] = end($problems);
            }
        }
    }
    throw new RuntimeException(implode(' | ', $problems) ?: 'Email is not set up yet');
}

/** Sends what is waiting, for about $seconds. Returns the ones it gives up on. */
function deliver(int $seconds): array
{
    $until = time() + $seconds;
    $reply = (string) run('SELECT email FROM site')->fetchColumn();
    $lost = [];
    $failed = 0; // three in a row: something is wrong with the senders, not with the addresses
    while ($failed < 3 && time() < $until && ($mail = run('SELECT * FROM emails WHERE sent_at IS NULL AND tries < ' . TRIES . ' AND try_at <= NOW() ORDER BY kind, id LIMIT 1')->fetch())) {
        if ($mail['kind'] === 'news') {
            $mail['token'] = run('SELECT token FROM subscribers WHERE email = ?', [$mail['address']])->fetchColumn();
            if (!$mail['token']) { // left the list in the meantime
                run('DELETE FROM emails WHERE id = ?', [$mail['id']]);
                continue;
            }
        }
        // Counted before sending: whatever happens next, it cannot go out again and again
        run('UPDATE emails SET try_at = NOW() + INTERVAL POW(2, tries) HOUR, tries = tries + 1 WHERE id = ?', [$mail['id']]);
        try {
            $by = send_email($mail + ['reply_to' => $reply]);
            run('UPDATE emails SET sent_at = NOW(), sent_by = ?, error = \'\' WHERE id = ?', [$by, $mail['id']]);
            $failed = 0;
        } catch (RuntimeException $e) {
            run('UPDATE emails SET error = ? WHERE id = ?', [substr(preg_replace('/[^ -~]+/', ' ', $e->getMessage()), 0, 500), $mail['id']]);
            $failed++;
            if ($mail['tries'] + 1 >= TRIES) {
                $lost[] = "{$mail['subject']}: {$e->getMessage()}";
            }
        }
    }
    return $lost;
}
