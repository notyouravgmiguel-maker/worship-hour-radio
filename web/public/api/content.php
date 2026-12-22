<?php
/**
 * Everything the public site shows from the database.
 * shortcut: one answer with every episode and transcript, split it when it nears 1 MB.
 */
declare(strict_types=1);

require __DIR__ . '/db.php';

guarded(function () {
    $episodes = run(
        "SELECT e.slug, e.title, p.name AS programme, COALESCE(NULLIF(e.cover, ''), p.cover) AS cover, e.audio,
                DATE(e.published_at) AS date, e.seconds, e.notes, e.transcript, e.links
         FROM episodes e JOIN programmes p ON p.id = e.programme_id
         WHERE " . OUT . ' ORDER BY e.published_at DESC, e.id'
    )->fetchAll();
    foreach ($episodes as &$episode) {
        $episode['notes'] = paragraphs($episode['notes']);
        $episode['links'] = json_decode($episode['links'] ?? 'null');
    }
    unset($episode);

    $site = run('SELECT * FROM site')->fetch();
    $platforms = [];
    foreach (['spotify', 'applepodcasts', 'amazonmusic', 'youtube'] as $brand) {
        $platforms[] = ['brand' => $brand, 'url' => $site[$brand]];
    }

    header('Cache-Control: no-cache'); // a new episode shows on the next visit
    answer(200, [
        'words' => (object) run('SELECT name, value FROM words')->fetchAll(PDO::FETCH_KEY_PAIR),
        'programmes' => run("SELECT name, line, photo, need FROM programmes WHERE active = 1 ORDER BY sort_order, id")->fetchAll(),
        'episodes' => $episodes,
        // One day of slack: the visitor's own clock decides when an event is over
        'events' => run('SELECT id, name, date, text, verse, place, link, signup FROM events WHERE date >= CURDATE() - INTERVAL 1 DAY ORDER BY date, id')->fetchAll(),
        'testimonies' => run('SELECT name, source, text FROM testimonies WHERE agreed = 1 ORDER BY sort_order, id')->fetchAll(),
        'platforms' => $platforms,
        'about' => ['story' => paragraphs($site['story']), 'people' => json_decode($site['people'] ?? '[]')],
        'contact' => ['whatsapp' => $site['whatsapp'], 'email' => $site['email'], 'whatsappChannel' => $site['whatsapp_channel'], 'instagram' => $site['instagram'], 'facebook' => $site['facebook'], 'tiktok' => $site['tiktok']],
    ]);
});
