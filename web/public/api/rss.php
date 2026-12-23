<?php
/**
 * The podcast feed for Spotify, Apple Podcasts and Amazon Music.
 * An episode is in it once it is out, is an MP3 or M4A, and its file size is known.
 */
declare(strict_types=1);

require __DIR__ . '/db.php';

const ITUNES = 'http://www.itunes.com/dtds/podcast-1.0.dtd';

/** The podcast apps say who they are when they read the feed: the admin then shows them as connected */
function note_reader(): void
{
    foreach (['spotify' => '~^Spotify/1\.0$~', 'applepodcasts' => '~iTMS~', 'amazonmusic' => '~^Amazon Music Podcast~'] as $brand => $name) {
        if (preg_match($name, $_SERVER['HTTP_USER_AGENT'] ?? '')) {
            $file = data_folder() . '/feed-readers.json';
            $seen = [$brand => (new DateTime('now', new DateTimeZone('+01:00')))->format('Y-m-d H:i:s')] + (array) json_decode((string) @file_get_contents($file), true);
            @file_put_contents($file, json_encode($seen), LOCK_EX);
        }
    }
}

guarded(function () {
    note_reader();
    $site = run('SELECT email, podcast_cover, podcast_name, podcast_about FROM site')->fetch();
    $episodes = run(
        "SELECT e.id, e.slug, e.title, e.notes, e.audio, e.bytes, e.seconds, e.published_at, COALESCE(NULLIF(e.cover, ''), p.cover) AS cover
         FROM episodes e JOIN programmes p ON p.id = e.programme_id
         WHERE " . OUT . " AND e.bytes > 0 AND e.audio REGEXP '[.](mp3|m4a)$'
         ORDER BY e.published_at DESC, e.id DESC"
    )->fetchAll();

    $xml = new XMLWriter();
    $xml->openMemory();
    $xml->setIndent(true);
    $xml->startDocument('1.0', 'UTF-8');
    $xml->startElement('rss');
    $xml->writeAttribute('version', '2.0');
    $xml->writeAttribute('xmlns:itunes', ITUNES);
    $xml->writeAttribute('xmlns:atom', 'http://www.w3.org/2005/Atom');
    $xml->startElement('channel');
    $tag = function (string $name, array $attributes) use ($xml): void {
        $xml->startElement($name);
        foreach ($attributes as $key => $value) {
            $xml->writeAttribute($key, (string) $value);
        }
        $xml->endElement();
    };
    // Control characters are not allowed in XML, and pasted text can hold them
    $write = fn(string $name, string $text) => $xml->writeElement($name, preg_replace('/[^\P{C}\n\t]/u', '', $text));

    $tag('atom:link', ['href' => site_url() . 'api/rss.php', 'rel' => 'self', 'type' => 'application/rss+xml']);
    $write('title', $site['podcast_name'] ?: 'Worship Hour Radio');
    $write('link', site_url());
    $write('language', 'en');
    $write('description', $site['podcast_about'] ?: 'Christian talk, testimonies, prayer and gospel music from Ondo State, Nigeria. To speak LIFE to the world.');
    $write('itunes:author', 'Worship Hour Radio');
    $write('itunes:explicit', 'false');
    $write('itunes:type', 'episodic');
    if ($site['podcast_cover'] !== '') {
        $tag('itunes:image', ['href' => full_url($site['podcast_cover'])]);
    }
    $xml->startElement('itunes:category');
    $xml->writeAttribute('text', 'Religion & Spirituality');
    $tag('itunes:category', ['text' => 'Christianity']);
    $xml->endElement();
    if ($site['email'] !== '') {
        $xml->startElement('itunes:owner');
        $write('itunes:name', 'Worship Hour Radio');
        $write('itunes:email', $site['email']);
        $xml->endElement();
    }

    foreach ($episodes as $e) {
        $xml->startElement('item');
        $write('title', $e['title']);
        $write('link', site_url() . "episodes/{$e['slug']}/");
        // Never changes, even if the title or address does: apps would show the episode twice
        $xml->startElement('guid');
        $xml->writeAttribute('isPermaLink', 'false');
        $xml->text("worship-hour-{$e['id']}");
        $xml->endElement();
        $write('pubDate', (new DateTime($e['published_at'], new DateTimeZone('+01:00')))->format(DATE_RSS));
        $write('description', $e['notes']);
        $tag('enclosure', ['url' => full_url($e['audio']), 'length' => $e['bytes'], 'type' => substr($e['audio'], -3) === 'mp3' ? 'audio/mpeg' : 'audio/x-m4a']);
        $write('itunes:duration', (string) $e['seconds']);
        $write('itunes:explicit', 'false');
        if (!preg_match('/\.webp$/i', $e['cover'])) { // podcast apps take JPG and PNG only
            $tag('itunes:image', ['href' => cover_url($e['cover'])]);
        }
        $xml->endElement();
    }
    $xml->endDocument();

    header('Content-Type: application/rss+xml; charset=utf-8');
    header('Cache-Control: public, max-age=300');
    echo $xml->outputMemory();
});
