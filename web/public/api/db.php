<?php
/** What every script here shares: settings, the database, answers and limits. */
declare(strict_types=1);

ini_set('display_errors', '0');

/** The account's home folder on cPanel, or C:\wamp on your own computer. Both are out of reach from the web. */
function home(): string
{
    if (preg_match('~^/home\d*/[^/]+(?=/)~', __DIR__, $home)) {
        return $home[0];
    }
    return dirname(__DIR__, 5);
}

/** From worship-hour.env in that folder (see docs/DEPLOY.md). Without the file: WAMP's defaults. */
function settings(): array
{
    static $settings;
    if ($settings === null) {
        $settings = ['host' => '127.0.0.1', 'name' => 'worshiphr', 'user' => 'root', 'password' => ''];
        $file = getenv('WORSHIP_CONFIG') ?: home() . '/worship-hour.env';
        if (is_file($file)) {
            $read = parse_ini_file($file, false, INI_SCANNER_RAW);
            if ($read === false) {
                throw new RuntimeException("Could not read $file");
            }
            $settings = array_merge($settings, $read);
        }
    }
    return $settings;
}

function db(): PDO
{
    static $db;
    if ($db === null) {
        $s = settings();
        $db = new PDO("mysql:host={$s['host']};dbname={$s['name']};charset=utf8mb4", $s['user'], $s['password'], [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_TIMEOUT => 5,
            PDO::MYSQL_ATTR_INIT_COMMAND => "SET time_zone = '+01:00'", // Nigeria, all year
        ]);
    }
    return $db;
}

function run(string $sql, array $values = []): PDOStatement
{
    $statement = db()->prepare($sql);
    $statement->execute($values);
    return $statement;
}

/** Sends JSON and stops. */
function answer(int $status, array $body): void
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    if (!headers_sent() && !preg_grep('/^Cache-Control:/i', headers_list())) {
        header('Cache-Control: no-store');
    }
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    exit;
}

/** Runs a script; anything unexpected is logged and the visitor sees only a plain message. */
function trouble(Throwable $e): string
{
    // What is wrong with the setup, without any names or passwords: anyone can see this
    $code = (string) $e->getCode();
    if (!extension_loaded('pdo_mysql')) {
        return 'PHP on this hosting cannot use the database. In cPanel, open Select PHP Version, then Extensions, and tick pdo_mysql.';
    }
    if (!is_file(getenv('WORSHIP_CONFIG') ?: home() . '/worship-hour.env') && $e instanceof PDOException) {
        return 'The file worship-hour.env is not in the home folder yet.';
    }
    if (strpos($e->getMessage(), 'Could not read') === 0) {
        return 'There is a mistake in the file worship-hour.env.';
    }
    $known = [
        '1698' => 'The database user or password in worship-hour.env is not right.',
        '1045' => 'The database user or password in worship-hour.env is not right.',
        '1044' => 'The database user may not use this database yet. Add the user to it in cPanel, with All Privileges.',
        '1049' => 'There is no database with the name in worship-hour.env.',
        '2002' => 'The database does not answer. The host in worship-hour.env is usually localhost.',
        '42S02' => 'A part of the database is missing. If it is empty, import schema.sql and then seed.sql. If it is older than the site, import update-2026-12-23.sql.',
        '42S22' => 'The database is older than the site. Import update-2026-12-22.sql.',
    ];
    if ($e instanceof PDOException) {
        return $known[$code] ?? "The database has a problem, number $code.";
    }
    return 'This is not available right now.';
}

function guarded(callable $script): void
{
    try {
        $script();
    } catch (Throwable $e) {
        error_log('Worship Hour: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
        answer(503, ['error' => trouble($e)]);
    }
}

/** Where forms are kept when the database is down, and who sent something lately. */
function data_folder(): string
{
    $dir = getenv('WORSHIP_DATA_DIR') ?: home() . '/worship-hour-forms';
    if (!is_dir($dir) && !@mkdir($dir, 0700) && !is_dir($dir)) {
        throw new RuntimeException("Could not make $dir");
    }
    return $dir;
}

/** Counts this try, and says whether the visitor's address made more than $max of this kind in $seconds (an hour at most). */
function too_many(string $kind, int $max, int $seconds): bool
{
    $dir = data_folder();
    $file = fopen("$dir/recent.json", 'c+');
    if (!$file || !flock($file, LOCK_EX)) {
        throw new RuntimeException('Could not open recent.json');
    }
    $who = hash('sha256', $dir . $kind . ($_SERVER['REMOTE_ADDR'] ?? '')); // scrambled: addresses are personal
    $list = json_decode((string) stream_get_contents($file), true);
    $list = array_values(array_filter(is_array($list) ? $list : [], fn($entry) => $entry[0] > time() - 3600));
    $tries = count(array_filter($list, fn($entry) => $entry[1] === $who && $entry[0] > time() - $seconds));
    if ($tries < $max) {
        $list[] = [time(), $who];
        ftruncate($file, 0);
        rewind($file);
        fwrite($file, json_encode($list));
    }
    fclose($file);
    return $tries >= $max;
}

/** The site's address, ending in /. The build writes it into every page. */
function site_url(): string
{
    preg_match('/<meta property="og:url" content="([^"]+)"/', (string) @file_get_contents(dirname(__DIR__) . '/index.html'), $found);
    return $found[1] ?? 'http://localhost:5173/';
}

/** Full address of a file on the site; uploaded files already have one. */
function full_url(string $path): string
{
    return preg_match('~^https?://~', $path) ? $path : site_url() . $path;
}

/** A cover is a name in covers/ or the address of an uploaded picture. */
function cover_url(string $cover): string
{
    return full_url(strpos($cover, '/') === false ? "covers/$cover.jpg" : $cover);
}

/** 2027-01-05 -> Tuesday 5 January 2027 */
function day_in_words(string $day): string
{
    return (new DateTime($day))->format('l j F Y');
}

function paragraphs(?string $text): array
{
    $text = trim($text ?? '');
    return $text === '' ? [] : preg_split('/\s*\R\s*\R\s*/u', $text);
}

/** Before that, visitors only see the waitlist */
function site_is_open(): bool
{
    return run("SELECT value FROM words WHERE name = 'site.open'")->fetchColumn() !== 'off';
}

/** Which episodes are out. Use with: episodes e JOIN programmes p ON p.id = e.programme_id */
const OUT = 'e.published = 1 AND e.published_at <= NOW() AND p.active = 1';
