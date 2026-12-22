<?php
/** The site's own page with one episode's title, words and picture in it. WhatsApp and Facebook do not run JavaScript. */
declare(strict_types=1);

require __DIR__ . '/../api/db.php';

$page = (string) file_get_contents(dirname(__DIR__) . '/index.html');
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-cache');

try {
    $slug = $_GET['slug'] ?? '';
    $episode = run(
        "SELECT e.slug, e.title, e.notes, COALESCE(NULLIF(e.cover, ''), p.cover) AS cover
         FROM episodes e JOIN programmes p ON p.id = e.programme_id WHERE e.slug = ? AND " . OUT,
        [is_string($slug) ? $slug : '']
    )->fetch();
    if ($episode) {
        $title = "{$episode['title']} | Worship Hour Radio";
        $about = paragraphs($episode['notes'])[0];
        $words = [
            'description' => $about,
            'og:title' => $title,
            'og:description' => $about,
            'og:url' => site_url() . "episodes/{$episode['slug']}/",
            'og:image' => cover_url($episode['cover']),
            'twitter:card' => 'summary',
        ];
        $page = preg_replace_callback('~<title>.*?</title>~s', fn() => '<title>' . htmlspecialchars($title) . '</title>', $page);
        $page = preg_replace_callback(
            '~(<meta (?:name|property)="([^"]+)" content=")[^"]*~',
            fn($m) => isset($words[$m[2]]) ? $m[1] . htmlspecialchars($words[$m[2]], ENT_QUOTES) : $m[0],
            $page
        );
    } else {
        http_response_code(404); // the page itself says so too
    }
} catch (Throwable $e) {
    error_log('Worship Hour page: ' . $e->getMessage()); // still send the page: it works without the database
}
echo $page;
