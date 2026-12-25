<?php
// Starts the built site with a throwaway database on this computer and checks every script the way a browser would use it.
// Run in web/ after npm run build, with WAMP on: C:\wamp\bin\php\php8.2.0\php.exe test/api.test.php
declare(strict_types=1);

$version = PHP_MAJOR_VERSION . PHP_MINOR_VERSION;
$name = "worshiphr_test$version";
$port = 8100 + (int) $version;
$folder = sys_get_temp_dir() . "/worship-hour-test$version-" . getmypid();
mkdir($folder);
$config = "$folder/worship-hour.env";
$lines = "name = \"$name\"\nsetup_code = \"a-long-setup-code-1\"\n";
file_put_contents($config, $lines);
$env = ['WORSHIP_CONFIG' => $config, 'WORSHIP_DATA_DIR' => $folder, 'WORSHIP_BACKUP_DIR' => "$folder/backups", 'WORSHIP_SMTP' => '127.0.0.1:' . ($port + 100), 'WORSHIP_STORAGE' => 'http://127.0.0.1:' . ($port + 200)] + getenv();
$dist = dirname(__DIR__) . '/dist';
$db = new PDO('mysql:host=127.0.0.1;charset=utf8mb4', 'root', '', [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
$count = 0;

function same($expected, $actual, string $what): void
{
    global $count;
    $count++;
    if ($expected !== $actual) {
        throw new Exception("$what\nexpected " . var_export($expected, true) . "\ngot " . var_export($actual, true));
    }
}
/** Loads .sql into the current database; an error in any statement is noticed */
function load(string $sql): void
{
    global $db;
    $all = $db->query($sql);
    while ($all->nextRowset());
    $all->closeCursor();
}
/** @return array{0: int, 1: mixed, 2: string} status, decoded JSON or text, headers */
function call(string $path, $body = null, string $cookie = '', array $headers = []): array
{
    global $port;
    $request = curl_init("http://127.0.0.1:$port/$path");
    curl_setopt_array($request, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_TIMEOUT => 15, CURLOPT_COOKIE => $cookie]);
    if ($body !== null) {
        $form = isset($body['form']);
        curl_setopt($request, CURLOPT_POSTFIELDS, $form ? http_build_query($body) : json_encode($body));
        $headers = array_merge($form || preg_grep('/^Content-Type/', $headers) ? [] : ['Content-Type: application/json'], $headers);
    }
    curl_setopt($request, CURLOPT_HTTPHEADER, $headers);
    [$top, $text] = explode("\r\n\r\n", (string) curl_exec($request), 2) + ['', ''];
    return [curl_getinfo($request, CURLINFO_HTTP_CODE), json_decode($text, true) ?? $text, $top];
}
function cookie(array $answer): string
{
    return preg_match('/^Set-Cookie: (worship_hour=[0-9a-f]{64});/mi', $answer[2], $m) ? $m[1] : '';
}
function forget_tries(): void
{
    global $folder;
    @unlink("$folder/recent.json");
}

/** Runs send-mail.php as the cron job does. Returns what it said and the new emails, decoded. */
function send_mail(string $test = ''): array
{
    global $folder, $dist, $env;
    $job = proc_open(array_merge([PHP_BINARY, "$dist/api/send-mail.php"], $test === '' ? [] : [$test]), [1 => ['pipe', 'w'], 2 => ['file', "$folder/log.txt", 'a']], $pipes, null, $env);
    $said = stream_get_contents($pipes[1]);
    proc_close($job);
    $mails = [];
    $files = glob("$folder/mail-*.eml");
    natsort($files);
    foreach ($files as $file) {
        $raw = file_get_contents($file);
        unlink($file);
        [$head] = explode("\r\n\r\n", $raw, 2);
        $all = iconv_mime_decode_headers($head, 0, 'UTF-8');
        $mails[] = ['by' => $all['X-User'], 'to' => $all['To'], 'from' => $all['From'], 'subject' => $all['Subject'], 'head' => $head, 'text' => readable($raw)];
    }
    return [$said, $mails];
}
function readable(string $raw): string
{
    preg_match_all('/Content-Transfer-Encoding: (\S+)\r\n\r\n(.*?)\r\n\r\n(?=--)/s', $raw, $parts, PREG_SET_ORDER);
    return implode("\n", array_map(fn($p) => $p[1] === 'base64' ? base64_decode($p[2]) : ($p[1] === 'quoted-printable' ? quoted_printable_decode($p[2]) : $p[2]), $parts));
}

$server = $post = $storage = null;
try {
    $db->exec("DROP DATABASE IF EXISTS $name");
    $server = proc_open([PHP_BINARY, '-S', "127.0.0.1:$port", '-t', $dist], [1 => ['file', "$folder/out.log", 'a'], 2 => ['file', "$folder/log.txt", 'a']], $pipes, null, $env);
    $post = proc_open([PHP_BINARY, __DIR__ . '/smtp.php', (string) ($port + 100), $folder], [1 => ['file', "$folder/out.log", 'a'], 2 => ['file', "$folder/log.txt", 'a']], $pipes);
    $storage = proc_open([PHP_BINARY, '-S', '127.0.0.1:' . ($port + 200), __DIR__ . '/storage.php'], [1 => ['file', "$folder/out.log", 'a'], 2 => ['file', "$folder/out.log", 'a']], $pipes, null, $env);
    for ($i = 0; $i < 50 && !(@fsockopen('127.0.0.1', $port) && @fsockopen('127.0.0.1', $port + 200)); $i++) {
        usleep(100000);
    }

    // No database yet
    foreach (['content', 'plan', 'rss', 'admin', 'session'] as $script) {
        [$status, $body] = call("api/$script.php", null, 'worship_hour=x');
        same([503, ['error' => 'There is no database with the name in worship-hour.env.']], [$status, $body], "$script without a database: what to do, no names");
    }
    file_put_contents($config, "user = \"nobody_here\"\npassword = \"wrong\"\n" . $lines);
    same(['error' => 'The database user or password in worship-hour.env is not right.'], call('api/content.php')[1], 'wrong password');
    exec('"' . PHP_BINARY . '" -n -r ' . escapeshellarg('require $argv[1]; echo trouble(new Exception());') . ' ' . escapeshellarg(dirname(__DIR__) . '/public/api/db.php'), $said);
    same(true, strpos(implode('', $said), 'pdo_mysql') !== false, 'PHP without its database part');
    file_put_contents($config, "this is ( not right\n");
    same(['error' => 'There is a mistake in the file worship-hour.env.'], call('api/content.php')[1], 'a file with a mistake');
    file_put_contents($config, $lines);
    same(200, call('episodes/page.php?slug=sample-journey')[0], 'episode page without a database');
    $prayer = ['form' => 'prayer', 'message' => '=cmd', 'name' => 'Ayọ̀'];
    same(200, call('forms/submit.php', $prayer)[0], 'form without a database');
    same(true, strpos(file_get_contents("$folder/prayer.csv"), "Ayọ̀") > 0 && strpos(file_get_contents("$folder/prayer.csv"), "'=cmd") > 0, 'is kept in a file');

    $db->exec("CREATE DATABASE $name; USE $name; SET time_zone = '+01:00'");
    same(['error' => 'A part of the database is missing. If it is empty, import schema.sql and then seed.sql. If it is older than the site, import update-2026-12-23.sql.'], call('api/content.php')[1], 'nothing imported');
    foreach (['schema', 'seed'] as $file) {
        load(file_get_contents(dirname(__DIR__, 2) . "/database/$file.sql"));
    }

    // What visitors get
    [$status, $c] = call('api/content.php');
    same([200, 3, 0, 4], [$status, count($c['episodes']), count($c['testimonies']), count($c['platforms'])], 'starting content');
    same(['The Journey', 'Testimony Time', 'Prayer Time', 'Bible Reading', 'Talk Shows', 'Gospel Music', 'Moral Stories'], array_column($c['programmes'], 'name'), 'programmes, in order');
    same(['photos/praying.webp', 'I need prayer'], [$c['programmes'][2]['photo'], $c['programmes'][2]['need']], 'what each one is for');
    same([['story' => [], 'people' => [['name' => 'Abimbola Adeleye', 'role' => 'Owner and host', 'photo' => 'photos/host.webp']]], ['whatsapp' => '', 'email' => '', 'whatsappChannel' => '', 'instagram' => '', 'facebook' => '', 'tiktok' => '']], [$c['about'], $c['contact']], 'empty details');
    $plan = call('api/plan.php')[1]['days'];
    same([365, ['day' => 1, 'reading' => 'Genesis 1–3', 'episode' => null]], [count($plan), $plan[0]], 'reading plan');

    // Strangers
    foreach (['admin.php', 'admin.php?list=messages', 'admin.php?list=episodes&id=1', 'session.php'] as $path) {
        same(401, call("api/$path")[0], "$path for a stranger");
        same(401, call("api/$path", null, 'worship_hour=' . str_repeat('a', 64))[0], "$path with an invented cookie");
    }
    same(401, call('api/admin.php?list=episodes&id=1', ['delete' => true])[0], 'a stranger deleting');
    same(401, call('api/upload.php', ['type' => 'audio/mpeg', 'size' => 1])[0], 'a stranger uploading');
    same([404, 404], [call('api/backup.php')[0], call('api/send-mail.php')[0]], 'cron jobs from the web');
    foreach (['db', 'auth', 'r2', 'mail', 'phpmailer/PHPMailer', 'phpmailer/SMTP'] as $script) {
        same('', call("api/$script.php")[1], "$script.php alone says nothing");
    }

    // Making an admin and signing in
    $me = ['email' => 'Me@Example.com ', 'password' => 'a good password'];
    same(403, call('api/session.php', ['setup_code' => 'wrong'] + $me)[0], 'wrong setup code');
    same(400, call('api/session.php', ['setup_code' => 'a-long-setup-code-1', 'password' => 'short'] + $me)[0], 'short password');
    $made = call('api/session.php', ['setup_code' => 'a-long-setup-code-1'] + $me);
    same([200, ['email' => 'me@example.com']], [$made[0], $made[1]], 'first admin');
    same(1, preg_match('/^Set-Cookie: worship_hour=.*HttpOnly.*SameSite=Strict/mi', $made[2]), 'cookie is protected');
    $first = cookie($made);
    same(200, call('api/session.php', null, $first)[0], 'signed in');
    same(0, (int) $db->query("SELECT COUNT(*) FROM sessions WHERE token_hash = '" . substr($first, 13) . "'")->fetchColumn(), 'the token itself is not stored');
    file_put_contents($config, "name = \"$name\"\nsetup_code = \"\"\n");
    same(403, call('api/session.php', ['setup_code' => ''] + $me)[0], 'an empty setup code never works');
    $wrong = call('api/session.php', ['password' => 'not this one'] + $me);
    $nobody = call('api/session.php', ['email' => 'no@example.com', 'password' => 'not this one']);
    same([401, $wrong[1]], [$nobody[0], $nobody[1]], 'an unknown address looks like a wrong password');
    same(400, call('api/session.php', ['email' => ['x'], 'password' => 'x'])[0], 'a list as email');
    $second = cookie(call('api/session.php', $me));
    same(200, call('api/session.php', null, $second)[0], 'signed in with the password');
    same(200, call('api/session.php', ['sign_out' => true], $first)[0], 'sign out');
    same([401, 200], [call('api/session.php', null, $first)[0], call('api/session.php', null, $second)[0]], 'only that one is signed out');
    for ($i = 0, $status = 0; $i < 12 && $status !== 429; $i++) {
        $status = call('api/session.php', ['password' => 'guess'] + $me)[0];
    }
    same(429, $status, 'guessing is stopped');
    forget_tries();

    $save = fn(string $query, array $body, array $headers = []) => call("api/admin.php?list=$query", $body, $second, $headers);
    $read = fn(string $query) => call("api/admin.php?list=$query", null, $second)[1];

    // Another site using the admin's browser
    same(403, $save('events&id=1', ['delete' => true], ['Sec-Fetch-Site: cross-site'])[0], 'from another site');
    same(403, $save('events&id=1', ['delete' => true], ['Sec-Fetch-Site: same-site'])[0], 'from a neighbour subdomain');
    same(403, $save('events&id=1', ['delete' => true], ['Content-Type: text/plain'])[0], 'as a plain form');
    same(8, count($read('events')['rows']), 'nothing was deleted');

    // Episodes
    $new = ['programme_id' => 1, 'slug' => 'e-yin-oluwa', 'title' => 'Ẹ yin "Olúwa" <b>&', 'notes' => "One & two\r\n\r\nThree\x0B", 'audio' => 'https://media.example.com/a.mp3', 'seconds' => 1800, 'bytes' => 500000000];
    [$status, $episode] = $save('episodes', $new);
    same([201, 0, null, 500000000], [$status, $episode['published'], $episode['links'], $episode['bytes']], 'a new episode is a draft');
    $id = $episode['id'];
    $out = fn() => array_column(call('api/content.php')[1]['episodes'], 'slug');
    same(3, count($out()), 'a draft is not on the site');
    same(404, call('episodes/page.php?slug=e-yin-oluwa')[0], 'a draft has no page');
    same(false, strpos(call('api/rss.php')[1], '<item>'), 'samples and drafts are not in the feed');
    same(200, $save("episodes&id=$id", ['published' => true, 'published_at' => date('Y-m-d', time() + 200000) . 'T08:00'])[0], 'planned for later');
    same(3, count($out()), 'it waits');
    same(1, call('api/admin.php', null, $second)[1]['scheduled'], 'overview');
    $save("bible_plan&id=1", ['episode_id' => $id]);
    same(null, call('api/plan.php')[1]['days'][0]['episode'], 'the plan does not give it away either');
    [$status, $episode] = $save("episodes&id=$id", ['published_at' => '2020-02-29T08:30', 'links' => ['spotify' => 'https://open.spotify.com/x'], 'cover' => 'https://media.example.com/c.png']);
    same([200, '2020-02-29 08:30:00', $new['title'], ['spotify' => 'https://open.spotify.com/x']], [$status, $episode['published_at'], $episode['title'], $episode['links']], 'only what is sent changes');
    $shown = call('api/content.php')[1]['episodes'][3];
    same(['e-yin-oluwa', 'The Journey', '2020-02-29', 1800, ['One & two', 'Three'], 'https://media.example.com/c.png'], [$shown['slug'], $shown['programme'], $shown['date'], $shown['seconds'], $shown['notes'], $shown['cover']], 'on the site');
    same('e-yin-oluwa', call('api/plan.php')[1]['days'][0]['episode'], 'and in the plan');

    $page = call('episodes/page.php?slug=e-yin-oluwa');
    same(200, $page[0], 'its page');
    foreach (['<title>Ẹ yin &quot;Olúwa&quot; &lt;b&gt;&amp; | Worship Hour Radio</title>', 'property="og:description" content="One &amp; two"', 'og:image" content="https://media.example.com/c.png"', '/episodes/e-yin-oluwa/"', 'twitter:card" content="summary"', '<div id="root">'] as $part) {
        same(true, strpos($page[1], $part) !== false, "page has $part");
    }
    same([404, 404], [call('episodes/page.php?slug[]=x')[0], call("episodes/page.php?slug='%20OR%201=1--%20")[0]], 'odd addresses');

    $feed = call('api/rss.php');
    $xml = new SimpleXMLElement($feed[1]);
    $item = $xml->channel->item;
    same([1, $new['title'], "worship-hour-$id", 'Sat, 29 Feb 2020 08:30:00 +0100', '500000000', 'audio/mpeg', '1800'], [
        count($item), (string) $item->title, (string) $item->guid, (string) $item->pubDate, (string) $item->enclosure['length'], (string) $item->enclosure['type'],
        (string) $item->children('itunes', true)->duration,
    ], 'podcast feed');

    foreach ([
        [['slug' => 'Bad Slug'] + $new, 400], [['slug' => "x\n"] + $new, 409 /* trimmed: x */, 'x'], [$new, 409], [['programme_id' => 99, 'slug' => 'y'] + $new, 409],
        [['audio' => 'javascript:alert(1)', 'slug' => 'y'] + $new, 400], [['audio' => '../../x', 'slug' => 'y'] + $new, 400], [['title' => '  ', 'slug' => 'y'] + $new, 400],
        [['seconds' => '12', 'slug' => 'y'] + $new, 400], [['seconds' => 99999999999, 'slug' => 'y'] + $new, 400], [['links' => ['evil' => 'https://x.com'], 'slug' => 'y'] + $new, 400],
        [['links' => ['spotify' => 'javascript:x'], 'slug' => 'y'] + $new, 400], [['published_at' => '2021-02-29 10:00', 'slug' => 'y'] + $new, 400], [['id' => 5, 'slug' => 'y'] + $new, 400],
        [['title' => str_repeat('ẹ', 201), 'slug' => 'y'] + $new, 400], [['title' => ['a'], 'slug' => 'y'] + $new, 400], [['id`=1;--' => 1], 400], [[], 400],
    ] as $try) {
        if (isset($try[2])) {
            $save('episodes', ['slug' => $try[2]] + $new);
        }
        same($try[1], $save('episodes', $try[0])[0], 'episode ' . json_encode($try[0]));
    }
    same(201, $save('episodes', ['title' => str_repeat('ẹ', 200), 'slug' => 'long'] + $new)[0], '200 accented letters fit');

    // The other lists
    same(409, $save('programmes&id=1', ['delete' => true])[0], 'a programme with episodes stays');
    same(201, $save('programmes', ['name' => 'Talk', 'cover' => 'bible'])[0], 'new programme');
    same(409, $save('programmes', ['name' => 'Talk', 'cover' => 'bible'])[0], 'twice');
    $save('programmes&id=1', ['active' => false]);
    same([2, false], [count($out()), strpos(call('api/rss.php')[1], '<item>')], 'a programme that is off takes its episodes along');
    $save('programmes&id=1', ['active' => true]);
    same(201, $save('events', ['name' => 'Today', 'date' => date('Y-m-d'), 'text' => 'x', 'link' => ''])[0], 'new event');
    same(400, $save('events', ['name' => 'x', 'date' => '2027-13-01', 'text' => 'x'])[0], 'month 13');
    same(201, $save('events', ['name' => 'Over', 'date' => '2020-01-01', 'text' => 'x'])[0], 'old event');
    same(false, in_array('Over', array_column(call('api/content.php')[1]['events'], 'name'), true), 'past events are hidden');
    same(201, $save('testimonies', ['name' => 'Ayọ̀', 'source' => 'Akure', 'text' => 'He did it.', 'agreed' => true])[0], 'new testimony');
    same([400, 400], [$save('testimonies', ['name' => 'x', 'text' => 'x'])[0], $save('testimonies', ['name' => 'x', 'text' => 'x', 'agreed' => false])[0]], 'a testimony needs the person\'s yes');
    $db->exec("INSERT INTO testimonies (name, text) VALUES ('Nobody asked', 'x')");
    same(['Ayọ̀'], array_column(call('api/content.php')[1]['testimonies'], 'name'), 'only those show');
    $db->exec("DELETE FROM testimonies WHERE name = 'Nobody asked'");
    [$status, $release] = $save('releases', ['minister' => 'A', 'song' => 'B', 'signed_on' => '2026-12-01', 'worldwide' => true, 'episode_id' => $id]);
    same([201, 1, 0, $id], [$status, $release['worldwide'], $release['sync'], $release['episode_id']], 'permission');
    same(400, $save('bible_plan', ['reading' => 'x'])[0], 'the plan has 365 days');
    same(400, $save('site&id=1', ['delete' => true])[0], 'site details stay');
    same(200, $save('site&id=1', ['whatsapp' => '2348012345678', 'email' => 'hi@example.com', 'spotify' => 'https://x.com/show', 'podcast_cover' => 'https://m.example.com/p.jpg', 'story' => "A\n\nB", 'people' => [['name' => 'Ada', 'role' => 'Host']]])[0], 'site details');
    foreach ([['whatsapp' => '+234 80'], ['email' => 'x'], ['spotify' => 'x.com'], ['people' => ['a' => 1]], ['people' => [['name' => 'A', 'role' => 'B', 'photo' => 'javascript:x']]]] as $bad) {
        same(400, $save('site&id=1', $bad)[0], 'site ' . json_encode($bad));
    }
    $c = call('api/content.php')[1];
    same(['https://x.com/show', ['A', 'B'], 'Ada', '2348012345678'], [$c['platforms'][0]['url'], $c['about']['story'], $c['about']['people'][0]['name'], $c['contact']['whatsapp']], 'shown on the site');
    same(true, strpos(call('api/rss.php')[1], '<itunes:email>hi@example.com</itunes:email>') !== false, 'and in the feed');
    $words = array_column($read('words')['rows'], 'id', 'name');
    same([200, 200, 200], [$save("words&id={$words['hero.title']}", ['value' => "Ẹ káàbọ̀\nhome"])[0], $save("words&id={$words['hero.photo_wide']}", ['value' => 'https://media.example.com/h.jpg'])[0], $save("words&id={$words['feature.prayer']}", ['value' => 'off'])[0]], 'wording, a photo and a switch');
    $shown = call('api/content.php')[1]['words'];
    same(["Ẹ káàbọ̀\nhome", 'https://media.example.com/h.jpg', 'off', 'on'], [$shown['hero.title'], $shown['hero.photo_wide'], $shown['feature.prayer'], $shown['feature.events']], 'are on the site');
    foreach ([['hero.photo_wide', 'javascript:x'], ['feature.prayer', 'maybe'], ['feature.prayer', ''], ['hero.title', str_repeat('x', 1001)]] as [$word, $bad]) {
        same(400, $save("words&id={$words[$word]}", ['value' => $bad])[0], "$word cannot be that");
    }
    same([400, 400, 400], [$save('words', ['value' => 'x'])[0], $save("words&id={$words['hero.title']}", ['name' => 'x'])[0], $save("words&id={$words['hero.title']}", ['delete' => true])[0]], 'the list itself is fixed');
    foreach (['admins', 'sessions', 'nothing', 'episodes`'] as $list) {
        same(404, call('api/admin.php?list=' . urlencode($list), null, $second)[0], "list $list");
    }
    same([404, 404, 404], [$save('episodes&id=999', ['title' => 'x'])[0], $save('episodes&id=abc', ['title' => 'x'])[0], call('api/admin.php?list[]=x', null, $second)[0]], 'things that do not exist');

    // Forms
    forget_tries();
    same(200, call('forms/submit.php', ['form' => 'journey', 'name' => 'Ẹniọlá', 'town' => 'Ondo', 'contact' => '080', 'song' => '=1+1'])[0], 'form');
    $message = $read('messages')['rows'][0];
    same(['journey', 'Ẹniọlá', '=1+1', 0], [$message['form'], $message['name'], $message['song'], $message['handled']], 'in the inbox as written');
    foreach ([['form' => 'journey', 'name' => 'x'], ['form' => 'admins'], ['form' => 'prayer', 'message' => 'x', 'leave_empty' => 'bot'], ['form' => 'prayer', 'message' => ['x']], ['form' => 'prayer', 'message' => str_repeat('x', 20001)]] as $bad) {
        same(400, call('forms/submit.php', $bad)[0], 'bad form');
    }
    same(200, call('forms/submit.php', ['form' => 'prayer', 'message' => str_repeat('ẹ', 6600)])[0], 'a long prayer fits');
    same([400, 400], [$save("messages&id={$message['id']}", ['message' => 'changed'])[0], $save('messages', ['handled' => true])[0]], 'messages cannot be rewritten or invented');
    same(1, $save("messages&id={$message['id']}", ['handled' => true])[1]['handled'], 'ticked off');
    for ($i = 2; $i < 20; $i++) {
        same(200, call('forms/submit.php', ['form' => 'prayer', 'message' => 'x'])[0], 'form ' . $i);
    }
    same(429, call('forms/submit.php', ['form' => 'prayer', 'message' => 'x'])[0], 'the 21st in an hour');

    // Waitlist and emails
    forget_tries();
    $open = fn(bool $yes) => $save('words&id=' . $db->query("SELECT id FROM words WHERE name = 'site.open'")->fetchColumn(), ['value' => $yes ? 'on' : 'off'])[0];
    same([true, 200], [call('api/admin.php', null, $second)[1]['open'], $open(false)], 'a new site is open, and can be closed');
    $join = fn(array $body, array $headers = []) => call('api/waitlist.php', $body, '', $headers)[0];
    same([200, 200, 200], [$join(['email' => ' Ada@Example.com ']), $join(['email' => 'ada@example.com']), $join(['email' => 'bola@example.com'])], 'joining');
    same([400, 400, 400, 403, 405], [$join(['email' => 'x']), $join(['email' => ['x']]), $join(['email' => 'bot@example.com', 'leave_empty' => 'x']), $join(['email' => 'c@example.com'], ['Sec-Fetch-Site: cross-site']), call('api/waitlist.php')[0]], 'not joining');
    same(['', []], send_mail(), 'quiet before a sender is set up');
    $ready = fn() => array_map(fn($what) => call('api/admin.php', null, $second)[1][$what], ['email_ready', 'uploads_ready', 'samples', 'email_error']);
    same([false, true, 3, null], $ready(), 'the overview says what is not set up yet');
    $with = $lines . "mail_from = \"hello@example.org\"\nresend_key = \"re_123\"\ngmail_user = \"station@gmail.com\"\ngmail_password = \"abcd efgh\"\n";
    file_put_contents($config, $with);
    file_put_contents("$folder/notify.txt", "helper@example.com\nnot an address\nME@example.com\n");
    $save("episodes&id=$id", ['announced' => true]);
    [$said, $mails] = send_mail();
    same(['', ['ada@example.com', 'bola@example.com', 'me@example.com', 'helper@example.com']], [$said, array_column($mails, 'to')], 'one confirmation each, then the team');
    same(['resend', 'Worship Hour Radio <hello@example.org>', 'Please confirm your email', true], [$mails[0]['by'], $mails[0]['from'], $mails[0]['subject'], strpos($mails[0]['head'], 'Reply-To: hi@example.com') !== false], 'from Resend');
    same([1, false], [preg_match('/Prayer requests: \d+.*People for The Journey: 1/s', $mails[2]['text']), strpos($mails[2]['text'], 'Ẹniọlá')], 'the team hears that something came, not what');
    same(true, strpos($mails[2]['text'], '/admin/#/messages') !== false, 'with a button to the messages');
    same(true, $ready()[0], 'email is set up now');
    same([0, 0], [preg_match('/^List-Unsubscribe/m', $mails[0]['head']), count(send_mail()[1])], 'and nothing twice');
    preg_match('~waitlist/\?confirm=([0-9a-f]{32})"~', $mails[0]['text'], $token);
    same([404, 404, 200, 200], [$join(['confirm' => 'x']), $join(['confirm' => ['x']]), $join(['confirm' => $token[1]]), $join(['confirm' => $token[1]])], 'confirming');
    same([1, 0], [call('api/admin.php', null, $second)[1]['subscribers'], call('api/admin.php', null, $second)[1]['emails_waiting']], 'overview counts them');
    same([false, 400], [array_key_exists('token', $read('subscribers')['rows'][0]), $save('subscribers', ['email' => 'x@example.com'])[0]], 'the admin sees who, and cannot add anyone');

    // Before the website opens
    $overview = fn() => call('api/admin.php', null, $second)[1];
    same([false, false, 'off'], [$overview()['open'], $overview()['launched'], call('api/content.php')[1]['words']['site.open']], 'closed: the waitlist only');
    same([true, false], [strpos($mails[0]['text'], 'when Worship Hour Radio opens') !== false, strpos($mails[0]['text'], 'See the episodes')], 'the confirmation says so');
    $save('episodes', ['slug' => 'held-back', 'title' => 'The first one', 'published' => true, 'published_at' => '2026-01-01 08:00'] + $new);
    same([], send_mail()[1], 'an episode waits for the opening');
    same([200, true], [$open(true), $overview()['open']], 'opening');
    [$said, $mails] = send_mail();
    same(['', [['ada@example.com', 'Worship Hour Radio is open']], true], [$said, array_map(fn($m) => [$m['to'], $m['subject']], $mails), strpos($mails[0]['text'], 'The first one (') !== false], 'the waitlist hears it, in one email, with what there is to hear');
    same([true, [200, 200], []], [$overview()['launched'], [$open(false), $open(true)], send_mail()[1]], 'only the first time');
    $db->exec("DELETE FROM episodes WHERE slug = 'held-back'");

    same(200, $save('site&id=1', ['instagram' => 'https://instagram.com/worship?a=1&b=2'])[0], 'a social link');
    $fresh = $save('episodes', ['slug' => 'ore-ofe', 'cover' => 'https://media.example.com/a.jpg', 'title' => "Oore-ọ̀fẹ́ <i>&", 'published' => true, 'published_at' => '2026-01-01 08:00'] + $new)[1];
    file_put_contents("$folder/refuse-resend.txt", '');
    [$said, $mails] = send_mail();
    same(['', 1, 'station@gmail.com', 'Worship Hour Radio <station@gmail.com>', 'ada@example.com', 'New episode: Oore-ọ̀fẹ́ <i>&'], [$said, count($mails), $mails[0]['by'], $mails[0]['from'], $mails[0]['to'], $mails[0]['subject']], 'a new episode, to those who confirmed, by Gmail when Resend refuses');
    same([true, true, false, 1], [strpos($mails[0]['text'], 'episodes/ore-ofe/') !== false, strpos($mails[0]['text'], 'Oore-ọ̀fẹ́ &lt;i&gt;&amp;') !== false, strpos($mails[0]['text'], '<i>&</h1>'), preg_match('~^List-Unsubscribe: <\S+api/waitlist\.php\?leave=' . $token[1] . '>\r\n.*?^List-Unsubscribe-Post: List-Unsubscribe=One-Click~ms', $mails[0]['head'])], 'its link, safe, and a way out');
    same([1, 1, true, false], [preg_match('~<a href="[^"]*episodes/ore-ofe/"><img src="https://media\.example\.com/a\.jpg"~', $mails[0]['text']), preg_match('~<a href="https://instagram\.com/worship\?a=1&amp;b=2"[^>]*>Instagram</a>~', $mails[0]['text']), strpos($mails[0]['text'], 'max-height:0') !== false, strpos($mails[0]['text'], '>TikTok<')], 'like a link preview: the picture leads to it, and our social links below');
    same([], send_mail()[1], 'once');

    foreach (['a', 'b'] as $slug) {
        $save('episodes', ['slug' => "two-$slug", 'published' => true, 'published_at' => '2026-01-02 08:00'] + $new);
    }
    file_put_contents("$folder/refuse-station@gmail.com.txt", '');
    [$said, $mails] = send_mail();
    $waits = $db->query("SELECT tries, error, try_at > NOW() + INTERVAL 50 MINUTE AS later FROM emails WHERE sent_at IS NULL")->fetchAll(PDO::FETCH_ASSOC);
    same(['', 0, 1, 1, 1], [$said, count($mails), count($waits), (int) $waits[0]['tries'], (int) $waits[0]['later']], 'both refuse: it waits an hour');
    same([true, true, false], [strpos($waits[0]['error'], 'Resend:') === 0, strpos($waits[0]['error'], '| Gmail:') > 0, strpos($waits[0]['error'], 're_123')], 'with the reason, without the key');
    unlink("$folder/refuse-resend.txt");
    unlink("$folder/refuse-station@gmail.com.txt");
    $db->exec('UPDATE emails SET try_at = NOW()');
    same(['2 new episodes to hear'], array_column(send_mail()[1], 'subject'), 'then it goes out: one email for two episodes');

    file_put_contents("$folder/refuse-address.txt", '');
    $db->exec("INSERT INTO emails (kind, address, subject, body, tries) VALUES ('team', 'gone@example.com', 'Lost', 'x', 7)");
    same(1, preg_match('/^Gave up on an email. Lost: .*nobody here/s', send_mail()[0]), 'the owner hears about one that never arrives');
    unlink("$folder/refuse-address.txt");
    same(1, call('api/admin.php', null, $second)[1]['emails_lost'], 'and sees it in the overview');
    same(true, strpos($ready()[3], 'nobody here') !== false, 'with the reason');

    [$said, $mails] = send_mail('owner@example.com');
    same([['resend', 'station@gmail.com'], 1], [array_column($mails, 'by'), preg_match('/^Resend: sent.*Gmail: sent/s', $said)], 'the test tries each one');

    $db->exec("UPDATE subscribers SET asked_at = '2020-01-01' WHERE confirmed_at IS NOT NULL");
    same(200, $join(['email' => 'ada@example.com']), 'joining again looks the same');
    same(['You are already on the list'], array_column(send_mail()[1], 'subject'), 'only the owner of the address learns it');
    $db->exec("INSERT INTO emails (kind, address, subject, body) VALUES ('news', 'ada@example.com', 'x', 'x')");
    same(200, call("api/waitlist.php?leave=$token[1]", ['form' => 1, 'List-Unsubscribe' => 'One-Click'])[0], 'the unsubscribe button in Gmail');
    same([[], 0, 200], [send_mail()[1], (int) $db->query("SELECT COUNT(*) FROM subscribers WHERE email = 'ada@example.com'")->fetchColumn(), $join(['leave' => $token[1]])], 'gone, and even a waiting email stays here');
    $db->exec("UPDATE subscribers SET asked_at = '2020-01-01'; UPDATE emails SET sent_at = '2020-01-01' WHERE address = 'bola@example.com'");
    send_mail();
    same('0', (string) $db->query('SELECT COUNT(*) FROM subscribers')->fetchColumn(), 'whoever never confirmed is forgotten');
    for ($i = 0, $status = 0; $i < 25 && $status !== 429; $i++) {
        $status = $join(['email' => "many$i@example.com"]);
    }
    same(429, $status, 'joining in bulk is stopped');

    // Events people can sign up for
    forget_tries();
    $db->exec("DELETE FROM subscribers; DELETE FROM emails; UPDATE messages SET told = 1; INSERT INTO subscribers (email, token, asked_at, confirmed_at) VALUES ('fan@example.com', REPEAT('f', 32), NOW(), NOW())");
    [$status, $night] = $save('events', ['name' => 'Worship night', 'date' => '2030-01-04', 'text' => 'Come and sing.', 'place' => 'City Hall, Akure', 'signup' => true]);
    $night = $night['id'];
    [$said, $mails] = send_mail();
    same(['', [['fan@example.com', 'You are invited: Worship night']]], [$said, array_map(fn($m) => [$m['to'], $m['subject']], $mails)], 'the waitlist hears about the event');
    same([true, true], [strpos($mails[0]['text'], "events/?event=$night") !== false, strpos($mails[0]['text'], 'Friday 4 January 2030') !== false], 'with the day and the way in');
    same([[], 1], [send_mail()[1], call("api/admin.php?list=events&id=$night", null, $second)[1]['announced']], 'once');
    $guest = ['event' => $night, 'name' => 'Ẹniọlá', 'email' => 'Eni@Example.com', 'phone' => '0803 123 4567', 'people' => 3, 'coming' => true];
    $sign = fn(array $change, array $headers = []) => call('api/event.php', $change + $guest, '', $headers)[0];
    same([400, 400, 400, 400, 400, 400], [$sign(['name' => ' ']), $sign(['email' => 'x']), $sign(['people' => 0]), $sign(['people' => 21]), $sign(['people' => '3']), $sign(['leave_empty' => 'x'])], 'answers that are not right');
    same([403, 405, 409, 409, 409], [$sign([], ['Sec-Fetch-Site: cross-site']), call('api/event.php')[0], $sign(['event' => 1]), $sign(['event' => 9999]), $sign(['event' => 'x'])], 'not from here, not open, not there');
    same([200, 200, 200], [$sign([]), $sign(['email' => 'no@example.com', 'coming' => false, 'people' => 1]), $sign(['name' => 'Someone else', 'coming' => false])], 'signing up, and a second time');
    $counts = fn() => array_intersect_key(call("api/admin.php?list=events&id=$night", null, $second)[1], ['coming' => 1, 'not_coming' => 1]);
    same(['coming' => 3, 'not_coming' => 1], $counts(), 'the second time changes nothing');
    [$said, $mails] = send_mail();
    same(['eni@example.com', 'no@example.com', 'You are on the list: Worship night', 'You cannot come: Worship night'], array_merge(array_column(array_slice($mails, 0, 2), 'to'), array_column(array_slice($mails, 0, 2), 'subject')), 'each gets one email');
    same([true, 'People answered about your event', true], [count($mails) > 2, $mails[2]['subject'], strpos($mails[2]['text'], 'Answers for events: 2') !== false], 'and the team hears');
    preg_match('~events/\?me=([0-9a-f]{32})~', $mails[0]['text'], $mine);
    $answer = fn(array $change) => call('api/event.php', $change + ['token' => $mine[1]]);
    same([200, 'Ẹniọlá', 3, 1, false], [$answer([])[0], $answer([])[1]['name'], $answer([])[1]['people'], $answer([])[1]['coming'], isset($answer([])[1]['email'])], 'the link shows the answer');
    same([404, 404, 400], [$answer(['token' => 'x'])[0], $answer(['token' => ['x']])[0], $answer(['coming' => true])[0]], 'bad links');
    same([200, ['coming' => 0, 'not_coming' => 2]], [$answer(['coming' => false, 'people' => 3])[0], $counts()], 'changing it');
    [$one] = $read('guests')['rows'];
    same([false, 400, 401], [isset($one['token']), $save('guests', $guest)[0], call('api/admin.php?list=guests')[0]], 'the list is for the admin only');
    same([400, 1], [$save("guests&id={$one['id']}", ['email' => 'x@example.com'])[0], $save("guests&id={$one['id']}", ['coming' => true])[1]['coming']], 'the admin can correct who comes');
    $db->exec("UPDATE events SET date = '2020-01-01' WHERE id = $night");
    same([409, 409], [$answer(['coming' => true, 'people' => 1])[0], $sign(['email' => 'late@example.com'])], 'over');
    $save("events&id=$night", ['delete' => true]);
    same([], $read('guests')['rows'], 'the list goes with the event');

    // Email settings in the admin
    file_put_contents($config, $lines);
    $email = fn(?array $body = null) => call('api/email.php', $body, $second);
    same([401, 401], [call('api/email.php')[0], call('api/email.php', ['gmail_user' => 'x@example.com'])[0]], 'not for strangers');
    same([200, [], false], [$email()[0], $email()[1]['senders'], $email()[1]['has_resend_key']], 'nothing yet');
    same(true, $email()[1]['ran'] !== null, 'the cron job was here');
    same([400, 400, 400, 400, 400], [$email(['mail_from' => 'x'])[0], $email(['mail_from' => 'us@gmail.com'])[0], $email(['resend_key' => 'x'])[0], $email(['gmail_password' => 'my normal one'])[0], $email(['notify' => ['x']])[0]], 'wrong ones');
    [$status, $set] = $email(['gmail_user' => 'us@gmail.com', 'gmail_password' => 'abcd efgh ijkl mnop', 'notify' => ['two@example.com']]);
    same([200, ['Gmail'], ['two@example.com'], true], [$status, $set['senders'], $set['notify'], $set['has_gmail_password']], 'Gmail');
    same(false, strpos(json_encode([$set, $email()]), 'abcdefgh'), 'the password never comes out');
    [$status, $test] = $email(['test' => true]);
    same([200, ['name' => 'Gmail', 'error' => '']], [$status, $test['tests'][0]], 'a test');
    same(['us@gmail.com', 'us@gmail.com', true], [glob("$folder/mail-*.eml") ? ($mails = send_mail()[1])[0]['by'] : '', trim(strrchr($mails[0]['from'], '<'), '<>'), $mails[0]['to'] === $test['to']], 'reaches the admin');
    file_put_contents("$folder/refuse-us@gmail.com.txt", '');
    same(true, $email(['test' => true])[1]['tests'][0]['error'] !== '', 'a wrong password is said');
    unlink("$folder/refuse-us@gmail.com.txt");
    same(['Resend', 'Gmail'], $email(['mail_from' => 'hello@example.org', 'resend_key' => 're_abc12345'])[1]['senders'], 'both');
    // Which one goes first
    same([['Resend', 'Resend'], 400, 400], [[$email()[1]['quick_first'], $email()[1]['news_first']], $email(['news_first' => 'x'])[0], $email(['quick_first' => ['Gmail']])[0]], 'Resend, unless someone chooses');
    same(['Resend', 'Gmail'], array_values(array_intersect_key($email(['news_first' => 'Gmail'])[1], ['quick_first' => 1, 'news_first' => 1])), 'news by Gmail');
    $three = "INSERT INTO emails (kind, address, subject, body) VALUES ('news', 'n@example.com', 'n', 'x'), ('team', 't@example.com', 't', 'x'), ('confirm', 'c@example.com', 'c', 'x')";
    $db->exec("DELETE FROM emails; INSERT INTO subscribers (email, token, asked_at, confirmed_at) VALUES ('n@example.com', REPEAT('n', 32), NOW(), NOW()); UPDATE messages SET told = 1; $three");
    $mails = send_mail()[1];
    same([['c', 'resend'], ['t', 'resend'], ['n', 'us@gmail.com']], array_map(fn($m) => [$m['subject'], $m['by']], $mails), 'confirmations, then the team, then the news, each by its own');
    same([0, 1, 0], array_map(fn($m) => preg_match('/^X-Priority: 1/m', $m['head']), $mails), 'only the team mail is marked important');
    file_put_contents("$folder/refuse-us@gmail.com.txt", '');
    $db->exec("DELETE FROM emails; $three");
    same(['resend', 'resend', 'resend'], array_column(send_mail()[1], 'by'), 'the other one still helps');
    unlink("$folder/refuse-us@gmail.com.txt");
    same(['Resend'], $email(['gmail_password' => ''])[1]['senders'], 'taking one out');

    // Writing to anyone
    forget_tries();
    $db->exec('DELETE FROM emails');
    $write = fn(array $mail) => $email(['write' => $mail + ['to' => ['Ada@example.com', 'ada@example.com', 'ben@example.com'], 'subject' => 'Ẹ káàbọ̀', 'body' => "Hello <b>\n\nCome on Sunday."]]);
    same(401, call('api/email.php', ['write' => ['to' => ['a@example.com'], 'subject' => 'x', 'body' => 'x']])[0], 'strangers write to nobody');
    same([400, 400, 400, 400, 400, 400, 400], [$write(['to' => []])[0], $write(['to' => ['x']])[0], $write(['to' => [['x']]])[0], $write(['to' => array_map(fn($n) => "p$n@example.com", range(1, 51))])[0], $write(['subject' => ' '])[0], $write(['body' => ['x']])[0], $write(['body' => str_repeat('x', 10001)])[0]], 'an email that is not right');
    same(0, (int) $db->query('SELECT COUNT(*) FROM emails')->fetchColumn(), 'and none of it waits');
    same([200, ['count' => 2]], array_slice($write(['subject' => "Ẹ káàbọ̀\r\nBcc: x@example.com"]), 0, 2), 'two people, one of them typed twice');
    same([2, 0, 0], array_values(array_intersect_key($email()[1]['lately'][0], ['count' => 1, 'sent' => 1, 'lost' => 1])), 'waiting');
    $mails = send_mail()[1];
    same([['ada@example.com', 'ben@example.com'], ['Ẹ káàbọ̀ Bcc: x@example.com'], 0], [array_map(fn($m) => strtolower($m['to']), $mails), array_values(array_unique(array_column($mails, 'subject'))), preg_match('/^(Bcc|List-Unsubscribe):/mi', $mails[0]['head'])], 'each their own, and nothing slips into the head');
    same([1, 0], [preg_match('/Hello &lt;b&gt;/', $mails[0]['text']), preg_match('/waitlist/', $mails[0]['text'])], 'shown as written');
    same([2, 2], [$email()[1]['lately'][0]['count'], $email()[1]['lately'][0]['sent']], 'sent');
    same([400, 400, 200], [$write(['button' => 'x'])[0], $write(['button' => ['join']])[0], $write(['to' => ['cy@example.com'], 'button' => 'join'])[0]], 'inviting someone to the list');
    same(1, preg_match('~<a href="[^"]*/waitlist/"><img src="[^"]*/share-waitlist\.jpg".*<a href="[^"]*/waitlist/"[^>]*>Add my email</a>~s', send_mail()[1][0]['text']), 'with a picture and a button that lead there');
    $listed = (int) $db->query('SELECT COUNT(*) FROM subscribers WHERE confirmed_at IS NOT NULL')->fetchColumn();
    same([$listed, $listed], [$email()[1]['waitlist'], $write(['everyone' => true, 'to' => []])[1]['count']], 'the whole waitlist');
    $mails = send_mail()[1];
    same([$listed, 1], [count($mails), preg_match('/^List-Unsubscribe:/m', $mails[0]['head'])], 'who can leave the list');

    // Comments
    forget_tries();
    $db->exec("INSERT INTO episodes (id, programme_id, slug, title, notes, audio, seconds, published, published_at) VALUES (900, 1, 'talk', 'Talk', 'x', 'x.mp3', 5, 1, NOW() - INTERVAL 1 DAY), (901, 1, 'later', 'Later', 'x', 'x.mp3', 5, 1, NOW() + INTERVAL 1 DAY)");
    $comment = fn(array $more = [], array $head = []) => call('api/comments.php', $more + ['episode' => 'talk', 'name' => 'Ẹniọlá', 'text' => "<b>Amen</b>\nThank you"], '', $head)[0];
    $seen = fn() => call('api/comments.php?episode=talk')[1]['comments'];
    same([201, []], [$comment(), $seen()], 'a comment waits for the team');
    same([400, 400, 400, 400, 404, 404, 403], [$comment(['name' => ' ']), $comment(['text' => ['x']]), $comment(['text' => str_repeat('x', 1001)]), $comment(['leave_empty' => 'x']), $comment(['episode' => 'later']), $comment(['episode' => 'nothing']), $comment([], ['Sec-Fetch-Site: cross-site'])], 'comments that are not right');
    $one = $read('comments')['rows'][0];
    same(['Talk', 'talk', 0, 1], [$one['episode'], $one['slug'], $one['approved'], call('api/admin.php', null, $second)[1]['new_comments']], 'the team sees it');
    same([400, 400, 401], [$save("comments&id={$one['id']}", ['text' => 'x'])[0], $save('comments', ['approved' => true])[0], call('api/admin.php?list=comments')[0]], 'comments cannot be rewritten or invented');
    same(1, $save("comments&id={$one['id']}", ['approved' => true])[1]['approved'], 'allowed');
    same([['name', 'text', 'reply', 'date'], "<b>Amen</b>\nThank you", ''], [array_keys($seen()[0]), $seen()[0]['text'], $seen()[0]['reply']], 'and shows as written');
    same([400, 'God bless you'], [$save("comments&id={$one['id']}", ['reply' => str_repeat('x', 1001)])[0], $save("comments&id={$one['id']}", ['reply' => ' God bless you '])[1]['reply']], 'the station answers');
    same('God bless you', $seen()[0]['reply'], 'and the answer shows');
    $db->exec("UPDATE words SET value = 'off' WHERE name = 'feature.comments'");
    same([409, 409], [$comment(), call('api/comments.php?episode=talk')[0]], 'switched off');
    $db->exec("UPDATE words SET value = 'on' WHERE name = 'feature.comments'");
    for ($i = 1; $i < 20; $i++) {
        $comment();
    }
    same(429, $comment(), 'too many comments');
    $db->exec("DELETE FROM episodes WHERE id >= 900; DELETE FROM pushes WHERE link = 'admin/#/comments'");
    same([], $read('comments')['rows'], 'comments go with the episode');

    // Which podcast apps read the feed
    same([], call('api/admin.php', null, $second)[1]['feed_readers'], 'none yet');
    call('api/rss.php', null, '', ['User-Agent: Mozilla/5.0 Spotify/1.2 Windows']);
    call('api/rss.php', null, '', ['User-Agent: Spotify/1.0']);
    call('api/rss.php', null, '', ['User-Agent: iTMS']);
    $readers = call('api/admin.php', null, $second)[1]['feed_readers'];
    same([['applepodcasts', 'spotify'], 1], [array_keys($readers), preg_match('/^\d{4}(-\d\d){2} \d\d(:\d\d){2}$/', $readers['spotify'])], 'the apps themselves, not a listener');

    // The bell
    $db->exec("INSERT INTO events (id, name, date, text, signup) VALUES (900, 'Vigil', '2030-01-01', 'x', 1); INSERT INTO guests (event_id, name, email, people, coming, token, signed_at, emailed_at) VALUES (900, 'Bọ́lá', 'b@example.com', 1, 0, REPEAT('b', 32), NOW() + INTERVAL 1 MINUTE, NOW())");
    $bell = call('api/admin.php', null, $second)[1];
    same(['kind' => 'not_coming', 'what' => 'Vigil', 'who' => 'Bọ́lá', 'about' => 900], array_diff_key($bell['recent'][0], ['at' => 1]), 'newest first');
    $times = array_column($bell['recent'], 'at');
    $sorted = $times;
    rsort($sorted);
    same([true, true, true, ['joined', 'message', 'not_coming']], [$bell['timer_ready'], count($times) <= 20, $times === $sorted, array_values(array_unique(array_filter(['joined', 'message', 'not_coming'], fn($k) => in_array($k, array_column($bell['recent'], 'kind'), true))))], 'the bell has all kinds, and knows the timer runs');
    same(false, strpos(json_encode($bell), str_repeat('b', 32)), 'without secrets');
    $db->exec('DELETE FROM events WHERE id = 900');

    // The team
    forget_tries();
    unlink("$folder/email.json");
    $db->exec('DELETE FROM emails; DELETE FROM pushes');
    $team = fn(?array $body = null, ?string $who = null) => call('api/team.php', $body, $who ?? $second);
    same([401, 401, 405], [$team(null, '')[0], $team(['email' => 'x@example.com'], '')[0], 405], 'not for strangers');
    same([400, 400, 409, 404, 400], [$team(['email' => 'x'])[0], $team(['email' => ['x']])[0], $team(['email' => $team()[1]['admins'][0]['email']])[0], $team(['id' => 9999, 'delete' => true])[0], $team(['id' => $team()[1]['admins'][0]['id']])[0]], 'not right');
    [$status, $added] = $team(['email' => ' Helper@Example.com ']);
    preg_match('~admin/#invite=([0-9a-f]{64})$~', $added['link'], $m);
    $invite = $m[1];
    $helper = array_values(array_filter($added['admins'], fn($a) => $a['email'] === 'helper@example.com'))[0];
    same([200, false, false, false], [$status, $helper['joined'], $helper['me'], $added['emailed']], 'invited, and the link is there without email');
    $come = fn(array $body) => call('api/session.php', $body);
    same([401, 401], [$come(['email' => 'helper@example.com', 'password' => ''])[0], $come(['email' => 'helper@example.com', 'password' => 'nobody'])[0]], 'no way in without choosing a password');
    same([403, 403, 400], [$come(['invite' => 'x', 'password' => 'long enough 1'])[0], $come(['invite' => ['x'], 'password' => 'long enough 1'])[0], $come(['invite' => $invite, 'password' => 'short'])[0]], 'a wrong link, and a short password');
    $in = $come(['invite' => $invite, 'password' => 'long enough 1', 'email' => 'me@example.com']);
    same([200, 'helper@example.com', 403], [$in[0], $in[1]['email'], $come(['invite' => $invite, 'password' => 'long enough 2'])[0]], 'only for the invited one, and once');
    $helping = cookie($in);
    same([200, 400], [$team(null, $helping)[0], $team(['id' => $helper['id'], 'delete' => true], $helping)[0]], 'the helper is in, and cannot take themself off');
    forget_tries();
    $again = $team(['id' => $helper['id'], 'link' => true])[1]['link'];
    same(200, $come(['email' => 'helper@example.com', 'password' => 'long enough 1'])[0], 'the old password works until the new link is used');
    $db->exec("UPDATE admins SET invite_until = NOW() - INTERVAL 1 MINUTE WHERE email = 'helper@example.com'");
    same(403, $come(['invite' => substr($again, -64), 'password' => 'long enough 3'])[0], 'too late');
    same([200, 401], [$team(['id' => $helper['id'], 'delete' => true])[0], $team(null, $helping)[0]], 'taken off and signed out');

    // Any other mailbox
    same([400, 400, 400], [$email(['smtp_host' => 'x'])[0], $email(['smtp_host' => 'a_b.com'])[0], $email(['smtp_port' => '25'])[0]], 'a server that is not right');
    [$status, $set] = $email(['smtp_host' => 'mail.example.org', 'smtp_port' => '587', 'smtp_user' => 'hello@example.org', 'smtp_password' => 'with a space']);
    same([200, ['Mailbox'], true, false], [$status, $set['senders'], $set['has_smtp_password'], strpos(json_encode($set), 'with a space')], 'my own mailbox');
    same(['hello@example.org', ''], [($t = $email(['test' => true])[1]['tests'][0])['error'] === '' ? send_mail()[1][0]['by'] : $t['error'], $t['error']], 'sends');
    same(['Mailbox', 'Gmail'], $email(['gmail_user' => 'us@gmail.com', 'gmail_password' => 'abcd efgh ijkl mnop', 'news_first' => 'Mailbox', 'quick_first' => 'Mailbox'])[1]['senders'], 'and can go first');

    // Reminders
    $db->exec("DELETE FROM emails; DELETE FROM subscribers; UPDATE messages SET told = 1; UPDATE guests SET told = 1; UPDATE episodes SET pushed = 1; UPDATE events SET pushed = 1, reminded = 1, announced = 1;
        INSERT INTO events (id, name, date, text, place, signup, announced, pushed) VALUES (901, 'Soon', CURDATE(), 'x', 'City Hall', 1, 1, 1), (902, 'Later', CURDATE() + INTERVAL 5 DAY, 'x', '', 1, 1, 1);
        INSERT INTO guests (event_id, name, email, people, coming, token, signed_at, emailed_at, told) VALUES
        (901, 'Eni', 'yes@example.com', 1, 1, REPEAT('1', 32), NOW() - INTERVAL 3 DAY, NOW(), 1), (901, 'Ola', 'no@example.com', 1, 0, REPEAT('2', 32), NOW() - INTERVAL 3 DAY, NOW(), 1),
        (902, 'Ada', 'later@example.com', 1, 1, REPEAT('3', 32), NOW() - INTERVAL 3 DAY, NOW(), 1)");
    [$said, $mails] = send_mail();
    same(['', [['yes@example.com', 'Today: Soon']], []], [$said, array_map(fn($m) => [$m['to'], $m['subject']], $mails), send_mail()[1]], 'only who comes, only near the day, only once');
    same(true, strpos($mails[0]['text'], 'events/?me=' . str_repeat('1', 32)) !== false, 'with a way to say no after all');
    same([200, 0], [$save('events&id=901', ['date' => '2031-01-01'])[0], (int) $db->query('SELECT reminded FROM events WHERE id = 901')->fetchColumn()], 'another day, another reminder');

    // Notifications. The first check is the worked example in RFC 8291.
    require dirname(__DIR__) . '/public/api/push.php';
    $public = raw64('BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8');
    $theirs = 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4';
    $pem = "-----BEGIN EC PRIVATE KEY-----\n" . chunk_split(base64_encode(hex2bin('30770201010420') . raw64('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw') . hex2bin('a00a06082a8648ce3d030107a144034200') . $public), 64, "\n") . "-----END EC PRIVATE KEY-----\n";
    same('DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN',
        url64(encrypt_push('When I grow up, I want to be a watermelon', raw64($theirs), raw64('BTBZMqHH6r4Tts7J_aSIgg'), openssl_pkey_get_private($pem), raw64('DGv6ra1nlYgDCS1FRnbzlw'))), 'sealed as the standard says');
    forget_tries();
    $db->exec('DELETE FROM emails; DELETE FROM pushes');
    $key = call('api/device.php')[1]['key'];
    same([65, $key], [strlen(raw64($key)), call('api/device.php')[1]['key']], 'one key, always the same');
    $phone = fn(string $id, array $more = [], string $who = '') => call('api/device.php', $more + ['endpoint' => "https://fcm.googleapis.com/push/$id", 'keys' => ['p256dh' => $theirs, 'auth' => 'BTBZMqHH6r4Tts7J_aSIgg']], $who)[0];
    same([400, 400, 400, 400, 401], [$phone('x', ['endpoint' => 'https://evil.example/fcm.googleapis.com/']), $phone('x', ['endpoint' => 'https://fcm.googleapis.com.evil.example/']), $phone('x', ['endpoint' => 'http://127.0.0.1/']), $phone('x', ['keys' => ['p256dh' => 'x', 'auth' => 'x']]), $phone('x', ['team' => true])], 'no strange addresses, no strangers on the team');
    same([200, 200, 200, 200], [$phone('one'), $phone('one'), $phone('gone'), $phone('boss', ['team' => true], $second)], 'saying yes');
    $heard = function () use ($folder) {
        $lines = file("$folder/pushed.txt", FILE_IGNORE_NEW_LINES) ?: [];
        file_put_contents("$folder/pushed.txt", '');
        return array_map(fn($line) => substr(explode(' ', $line)[0], 6), $lines);
    };
    file_put_contents("$folder/pushed.txt", '');
    $db->exec("INSERT INTO events (id, name, date, text, signup) VALUES (903, 'Praise', '2030-01-01', 'x', 1)");
    send_mail();
    $first = $heard();
    sort($first);
    send_mail();
    same([['gone', 'one'], [], 2, 0], [$first, $heard(), (int) $db->query('SELECT COUNT(*) FROM devices')->fetchColumn(), (int) $db->query('SELECT COUNT(*) FROM pushes')->fetchColumn()], 'listeners hear of the event once, and the phone that is gone is forgotten');
    call('forms/submit.php', ['form' => 'prayer', 'message' => 'Secret words']);
    same(false, strpos(json_encode($db->query('SELECT * FROM pushes')->fetchAll()), 'Secret'), 'not what they wrote');
    send_mail();
    same(['boss'], $heard(), 'the team hears that someone wrote');
    $save('words&id=' . $db->query("SELECT id FROM words WHERE name = 'feature.push'")->fetchColumn(), ['value' => 'off']);
    $db->exec("INSERT INTO events (id, name, date, text, signup) VALUES (904, 'Quiet', '2030-01-01', 'x', 1)");
    send_mail();
    same([[], 200, 200, 0], [$heard(), $phone('one', ['off' => true]), $phone('boss', ['off' => true, 'team' => true]), (int) $db->query('SELECT COUNT(*) FROM devices')->fetchColumn()], 'switched off, and saying no');
    $db->exec('DELETE FROM events WHERE id > 900; DELETE FROM emails; DELETE FROM pushes; UPDATE messages SET told = 1; UPDATE words SET value = \'\' WHERE name = \'feature.push\'');

    // Colours, the order of the home page, and the waitlist's own switch
    $word = fn(string $name, $value) => $save('words&id=' . $db->query("SELECT id FROM words WHERE name = '$name'")->fetchColumn(), ['value' => $value])[0];
    same([200, 400, 400, 200, 400], [$word('look.main', '#ff8800'), $word('look.main', 'red'), $word('look.dark', '#000;}'), $word('home.order', 'episodes,listen'), $word('home.order', '<b>')], 'looks');
    same('#ff8800', call('api/content.php')[1]['words']['look.main'] ?? '', 'the site gets them');
    $save('words&id=' . $db->query("SELECT id FROM words WHERE name = 'site.open'")->fetchColumn(), ['value' => 'on']);
    same([200, 400, 200, 409, 200, 200], [$word('feature.waitlist', 'off'), $join(['email' => 'x']), $word('feature.newsletter', 'off'), $join(['email' => 'late@example.com']), $word('feature.waitlist', 'on'), $word('feature.newsletter', 'on')], 'without the waitlist there is the newsletter; with both off nobody joins');
    $db->exec("UPDATE words SET value = '#f4b613' WHERE name = 'look.main'");
    unlink("$folder/email.json");

    // Music for the breaks, and the podcast's own words
    $track = ['name' => 'Morning', 'audio' => 'https://media.example.com/audio/m.mp3', 'bytes' => 5, 'seconds' => 90, 'licence' => 'https://pixabay.com/music/x'];
    same([401, 400, 201], [call('api/admin.php?list=tracks')[0], $save('tracks', ['licence' => ''] + $track)[0], $save('tracks', $track)[0]], 'music needs its licence');
    same([1, null], [count($read('tracks')['rows']), call('api/content.php')[1]['tracks'] ?? null], 'and is not on the site');
    same(true, strpos(call('api/rss.php')[1], '<title>Worship Hour Radio</title>') !== false, 'the podcast has a name');
    $picture = fn() => (string) simplexml_load_string(call('api/rss.php')[1])->channel->children('itunes', true)->image->attributes()['href'];
    same('https://m.example.com/p.jpg', $picture(), 'the picture you chose');
    $save('site&id=1', ['podcast_cover' => '']);
    same([1, true], [preg_match('~/podcast\.jpg$~', $picture()), is_file(dirname(__DIR__) . '/public/podcast.jpg')], 'or our own');
    $save('site&id=1', ['podcast_name' => 'Ìjọsìn & more', 'podcast_about' => 'About <us>']);
    $feed = simplexml_load_string(call('api/rss.php')[1]);
    same(['Ìjọsìn & more', 'About <us>'], [(string) $feed->channel->title, (string) $feed->channel->description], 'or the one you give it');
    unlink("$folder/email.json");
    $db->exec("DELETE FROM episodes WHERE slug LIKE 'two-%' OR slug = 'ore-ofe'");
    file_put_contents($config, $lines);

    // Uploads. The first check is the worked example in Amazon's documentation of this signature.
    require dirname(__DIR__) . '/public/api/r2.php';
    same('aeeed9bbccd4d02ee5c0109b86d86835f995330da4c265957d157751f604d404', substr(signed_url('GET', 'examplebucket.s3.amazonaws.com', '/test.txt', [], 'AKIAIOSFODNN7EXAMPLE', 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY', 'us-east-1', 86400, 1369353600), -64), 'signature');
    $file = ['type' => 'audio/mpeg', 'size' => 1000, 'name' => '../../My Sông (1).mp3'];
    $upload = fn(array $body) => call('api/upload.php', $body, $second);
    // On the hosting itself, in parts
    [$status, $links] = $upload(['size' => 6] + $file);
    same([200, 1, 1572864], [$status, preg_match('~^audio/\d{4}/\d\d/my-s-ng-1-[0-9a-f]{12}\.mp3$~', $links['key']), $links['part']], 'a readable name');
    $told = null;
    $part = function (string $text, int $from, array $change = [], ?string $who = null) use (&$links, &$told, $port, &$second, $folder): int {
        file_put_contents("$folder/part.txt", $text);
        $request = curl_init("http://127.0.0.1:$port/api/upload.php");
        curl_setopt_array($request, [CURLOPT_RETURNTRANSFER => true, CURLOPT_COOKIE => $who ?? $second, CURLOPT_POSTFIELDS => $change + ['key' => $links['key'], 'size' => 6, 'from' => $from, 'part' => new CURLFile("$folder/part.txt")]]);
        $told = json_decode((string) curl_exec($request), true);
        return curl_getinfo($request, CURLINFO_HTTP_CODE);
    };
    $kept = "$dist/media/{$links['key']}";
    same([401, 400, 400, 400, 409], [$part('abc', 0, [], ''), $part('abc', 0, ['key' => '../api/x.php']), $part('abc', 0, ['key' => str_replace('.mp3', '.php', $links['key'])]), $part('abcdefg', 0), $part('def', 3)], 'parts that are not right');
    same([200, 200, false], [$part('abc', 0), $part('abc', 0), is_file($kept)], 'the first part, twice, is not on the web yet');
    same([409, 200, 200], [$part('def', 2), $part('def', 3), $part('def', 3)], 'the last one');
    same([['have' => 6, 'url' => "media/{$links['key']}", 'copy' => null], 'abcdef'], [$told, call("media/{$links['key']}")[1]], 'and there it is');
    unlink($kept);

    // With a private bucket: it stays here, and a copy goes to Backblaze
    $bucket = $lines . "r2_host = \"s3.eu-central-003.backblazeb2.com\"\nr2_key = \"k\"\nr2_secret = \"very-secret\"\nr2_bucket = \"station\"\nr2_backup_bucket = \"station\"\n";
    file_put_contents($config, $bucket);
    $stored = fn() => json_decode((string) @file_get_contents("$folder/stored.json"), true);
    $links = $upload(['size' => 6] + $file)[1];
    $kept = "$dist/media/{$links['key']}";
    $copy = fn($key) => call('api/upload.php', ['copy' => $key], $second);
    same([404, 400], [$copy($links['key'])[0], $copy('../api/x.php')[0]], 'nothing to copy yet');
    same([200, 200, 'later', null], [$part('abc', 0), $part('def', 3), $told['copy'], $stored()], 'done before the copy starts');
    same([[200, ['url' => "media/{$links['key']}", 'copied' => true]], true], [array_slice($copy($links['key']), 0, 2), is_file($kept)], 'copied, and still here');
    same(['PUT', 'audio/mpeg', 'abcdef', 1], [$stored()[0], $stored()[2], base64_decode($stored()[3]), preg_match("~^/station/media/{$links['key']}\?.*Credential=k%2F\d{8}%2Feu-central-003%2Fs3.*SignedHeaders=content-type%3Bhost~", $stored()[1])], 'whole, signed for its region');
    same(false, strpos($stored()[1] . json_encode([$links, $told]), 'very-secret'), 'the secret stays here');
    file_put_contents("$folder/refuse-storage.txt", '');
    same([200, false, true], [$copy($links['key'])[0], $copy($links['key'])[1]['copied'], is_file($kept)], 'when the storage refuses, nothing is lost');
    unlink("$folder/refuse-storage.txt");
    file_put_contents($config, $bucket . "r2_public = \"https://media.example.com/\"\n");
    same(['first', "https://media.example.com/media/{$links['key']}", false], [$part('def', 3) === 200 ? $told['copy'] : '', $copy($links['key'])[1]['url'], is_file($kept)], 'with a public bucket it plays from there');
    for ($empty = dirname($kept); $empty !== $dist && @rmdir($empty);) {
        $empty = dirname($empty);
    }
    same(true, call('api/admin.php', null, $second)[1]['uploads_ready'], 'the overview knows uploads work');
    foreach ([['type' => 'text/html'], ['type' => 'image/svg+xml'], ['size' => 0], ['size' => 600 * 1048576], ['size' => '9'], ['type' => ['x']]] as $bad) {
        same(400, $upload($bad + $file)[0], 'upload ' . json_encode($bad));
    }

    // Backup, and putting it back
    file_put_contents($config, $bucket);
    $backup = proc_open([PHP_BINARY, "$dist/api/backup.php"], [1 => ['pipe', 'w']], $pipes, null, $env);
    $said = stream_get_contents($pipes[1]);
    same([0, 'Saved'], [proc_close($backup), substr($said, 0, 5)], "backup: $said");
    same([1, 1], [preg_match('/Copied to the storage/', $said), preg_match('~^/station/backups/worship-hour-~', $stored()[1])], 'and copied to the private bucket');
    file_put_contents($config, $bucket . "r2_public = \"https://media.example.com/\"\n");
    $backup = proc_open([PHP_BINARY, "$dist/api/backup.php"], [1 => ['pipe', 'w']], $pipes, null, $env);
    same([1, 1], [preg_match('/everyone can read/', stream_get_contents($pipes[1])), proc_close($backup)], 'never to a public one');
    file_put_contents($config, $lines);
    $tables = ['programmes', 'episodes', 'events', 'bible_plan', 'messages', 'testimonies', 'releases', 'site', 'words', 'admins', 'subscribers', 'guests', 'tracks', 'comments'];
    $all = fn() => array_map(fn($table) => $db->query("SELECT * FROM $table")->fetchAll(PDO::FETCH_ASSOC), $tables);
    $before = $all();
    $db->exec("DROP DATABASE $name; CREATE DATABASE $name; USE $name; SET time_zone = '+01:00'");
    load(gzdecode(file_get_contents(glob("$folder/backups/*.sql.gz")[0])));
    same(true, $before === $all(), 'everything is back');
    same(401, call('api/session.php', null, $second)[0], 'signed out after a restore');

    same(200, $save("episodes&id=$id", ['delete' => true])[0] === 401 ? 200 : 0, 'and cannot save');
    $second = cookie(call('api/session.php', $me));
    same(200, call("api/admin.php?list=episodes&id=$id", ['delete' => true], $second)[0], 'delete an episode');
    same([null, null], [call('api/admin.php?list=bible_plan&id=1', null, $second)[1]['episode_id'], call('api/admin.php?list=releases&id=1', null, $second)[1]['episode_id']], 'the plan and the permission stay');
    $db->exec('DELETE FROM episodes; DELETE FROM testimonies');
    same([200, []], [call('api/content.php')[0], call('api/content.php')[1]['episodes']], 'an empty station');
    same(200, call('api/rss.php')[0], 'an empty feed');
    echo 'PHP ' . PHP_VERSION . ": all $count checks passed\n";
} catch (Throwable $e) {
    echo 'PHP ' . PHP_VERSION . " FAILED after $count checks: {$e->getMessage()}\n" . implode('', array_slice(preg_grep('/Worship|PHP /', file("$folder/log.txt") ?: []), -4));
    $failed = true;
} finally {
    foreach (array_filter([$server, $post, $storage]) as $started) {
        proc_terminate($started);
        proc_close($started);
    }
    $db->exec("DROP DATABASE IF EXISTS $name");
    array_map('unlink', array_merge(glob("$folder/backups/*"), glob("$folder/*.*")));
    @rmdir("$folder/backups");
    rmdir($folder);
}
exit(isset($failed) ? 1 : 0);
