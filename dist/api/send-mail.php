<?php
/**
 * Writes the emails about new episodes, events and messages, then sends everything that is waiting.
 * Run by a cPanel cron job every minute, never from the web. To test the settings:
 *   php send-mail.php you@example.com
 */
declare(strict_types=1);

require __DIR__ . '/mail.php';

if (isset($_SERVER['REQUEST_METHOD'])) {
    answer(404, ['error' => 'Not found.']);
}

/** One email to everyone on the waitlist about all episodes that came out since the last one */
function tell_waitlist(): void
{
    $new = run("SELECT e.id, e.slug, e.title, e.notes, p.name, COALESCE(NULLIF(e.cover, ''), p.cover) AS cover FROM episodes e JOIN programmes p ON p.id = e.programme_id WHERE " . OUT . " AND e.announced = 0 AND e.slug NOT LIKE 'sample-%' ORDER BY e.published_at, e.id")->fetchAll();
    if (!$new) {
        return;
    }
    if (count($new) === 1) {
        [$subject, $body, $link, $button] = ["New episode: {$new[0]['title']}", $new[0]['name'] . "\n\n" . (paragraphs($new[0]['notes'])[0] ?? ''), "episodes/{$new[0]['slug']}/", 'Listen now'];
        $picture = cover_url($new[0]['cover']);
    } else {
        $names = array_map(fn($e) => "{$e['title']} ({$e['name']})", array_slice($new, 0, 20));
        [$subject, $body, $link, $button] = [count($new) . ' new episodes to hear', implode("\n\n", $names), 'episodes/', 'See the episodes'];
        $picture = site_url() . 'share.jpg';
    }
    db()->beginTransaction(); // both or neither: nobody gets it twice, nobody is left out
    run("INSERT INTO emails (kind, address, subject, body, link, button, picture) SELECT 'news', email, ?, ?, ?, ?, ? FROM subscribers WHERE confirmed_at IS NOT NULL", [$subject, $body, site_url() . $link, $button, $picture]);
    run('UPDATE episodes SET announced = 1 WHERE id IN (' . implode(', ', array_map('intval', array_column($new, 'id'))) . ')');
    db()->commit();
}

/** Once, when the website opens: what everyone on the waitlist was waiting for */
function tell_open(): void
{
    if (run('SELECT launched FROM site')->fetchColumn()) {
        return;
    }
    $out = run('SELECT e.id, e.title, p.name FROM episodes e JOIN programmes p ON p.id = e.programme_id WHERE ' . OUT . " AND e.slug NOT LIKE 'sample-%' ORDER BY e.published_at DESC, e.id DESC")->fetchAll();
    $first = array_map(fn($e) => "{$e['title']} ({$e['name']})", array_slice($out, 0, 5));
    $body = "You asked to be the first to know: the website is open. Come and listen, any time, for free." . ($first ? "\n\nStart with one of these:\n" . implode("\n", $first) : '');
    db()->beginTransaction();
    run("INSERT INTO emails (kind, address, subject, body, link, button, picture) SELECT 'news', email, 'Worship Hour Radio is open', ?, ?, 'Start listening', ? FROM subscribers WHERE confirmed_at IS NOT NULL", [$body, site_url(), site_url() . 'share.jpg']);
    run('UPDATE site SET launched = 1');
    if ($out) { // this email was about them too
        run('UPDATE episodes SET announced = 1 WHERE id IN (' . implode(', ', array_map('intval', array_column($out, 'id'))) . ')');
    }
    db()->commit();
}

/** One email to everyone on the waitlist for each event that people can sign up for */
function tell_events(): void
{
    foreach (run('SELECT id, name, date, place, text FROM events WHERE signup = 1 AND announced = 0 AND date >= CURDATE() ORDER BY date')->fetchAll() as $event) {
        $when = day_in_words($event['date']) . ($event['place'] === '' ? '' : "\n{$event['place']}");
        db()->beginTransaction();
        run("INSERT INTO emails (kind, address, subject, body, link, button, picture) SELECT 'news', email, ?, ?, ?, 'Sign up', ? FROM subscribers WHERE confirmed_at IS NOT NULL", ["You are invited: {$event['name']}", "$when\n\n{$event['text']}", site_url() . "events/?event={$event['id']}", site_url() . 'share.jpg']);
        run('UPDATE events SET announced = 1 WHERE id = ?', [$event['id']]);
        db()->commit();
    }
}

/** What people wrote stays off email: it only says that something came. At most one every 15 minutes. */
function tell_team(): void
{
    $last = (int) run('SELECT MAX(id) FROM messages')->fetchColumn(); // one that arrives right now is for the next time
    $new = run('SELECT form, COUNT(*) FROM messages WHERE told = 0 AND id <= ? GROUP BY form', [$last])->fetchAll(PDO::FETCH_KEY_PAIR);
    $last_guest = (int) run('SELECT MAX(id) FROM guests')->fetchColumn();
    $guests = (int) run('SELECT COUNT(*) FROM guests WHERE told = 0 AND id <= ?', [$last_guest])->fetchColumn();
    if ((!$new && !$guests) || !($team = team()) || run("SELECT 1 FROM emails WHERE kind = 'team' AND created_at > NOW() - INTERVAL 15 MINUTE LIMIT 1")->fetch()) {
        return;
    }
    $names = ['testimony' => 'Testimonies', 'prayer' => 'Prayer requests', 'journey' => 'People for The Journey'];
    $lines = array_map(fn($form, $count) => "$names[$form]: $count", array_keys($new), $new);
    if ($guests) {
        $lines[] = "Answers for events: $guests";
    }
    $waiting = run('SELECT COUNT(*) FROM messages WHERE handled = 0')->fetchColumn();
    db()->beginTransaction();
    foreach ($team as $address) {
        queue_email('team', $address, $new ? 'Action needed: new messages on Worship Hour Radio' : 'People answered about your event', implode("\n", $lines) . "\n\nMessages waiting for you: $waiting", site_url() . ($new ? 'admin/#/messages' : 'admin/#/events'), $new ? 'Read the messages' : 'See who is coming');
    }
    run('UPDATE messages SET told = 1 WHERE id <= ?', [$last]);
    run('UPDATE guests SET told = 1 WHERE id <= ?', [$last_guest]);
    db()->commit();
}

try {
    if (isset($argv[1])) {
        foreach (array_keys(senders()) ?: ['Nothing'] as $name) {
            try {
                send_email(['address' => $argv[1], 'subject' => "Test through $name", 'body' => 'It works.', 'link' => site_url(), 'button' => 'Open the site'], $name);
                echo "$name: sent. Look in the inbox, and in spam.\n";
            } catch (RuntimeException $e) {
                echo $e->getMessage() . "\n";
            }
        }
        exit;
    }
    touch(data_folder() . '/mail-ran.txt'); // the admin sees when this ran last
    // Quiet until a sender is set up. And one at a time: the one before may still be busy.
    if (!senders() || !run("SELECT GET_LOCK(CONCAT('worship hour mail ', DATABASE()), 0)")->fetchColumn()) {
        exit;
    }
    if (site_is_open()) { // until then an episode's link only leads to the waitlist
        tell_open();
        tell_waitlist();
    }
    tell_events();
    tell_team();
    foreach (deliver(50) as $lost) {
        echo "Gave up on an email. $lost\n"; // cPanel emails what a cron job prints
    }
    run('DELETE FROM emails WHERE COALESCE(sent_at, try_at) < NOW() - INTERVAL 30 DAY AND (sent_at IS NOT NULL OR tries >= ' . TRIES . ')');
    // Never pressed the button. Whoever joined before email was set up gets their 30 days from the first email.
    run('DELETE FROM subscribers WHERE confirmed_at IS NULL AND asked_at < NOW() - INTERVAL 30 DAY AND email NOT IN (SELECT address FROM emails)');
} catch (Throwable $e) {
    echo 'Sending email failed: ' . $e->getMessage() . "\n";
    exit(1);
}
