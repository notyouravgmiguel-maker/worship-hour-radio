<?php
/**
 * What listeners say about an episode. The team reads each one before it shows.
 *   GET  ?episode=slug                 the ones that show, newest first
 *   POST {episode, name, text}         write one
 * shortcut: the newest 100, add pages when an episode has more.
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';
require __DIR__ . '/push.php';

guarded(function () {
    $method = $_SERVER['REQUEST_METHOD'];
    if (run("SELECT value FROM words WHERE name = 'feature.comments'")->fetchColumn() === 'off') {
        answer(409, ['error' => 'Comments are closed.']);
    }
    if ($method === 'GET') {
        answer(200, ['comments' => run(
            'SELECT c.name, c.text, c.reply, DATE(c.created_at) AS date FROM comments c JOIN episodes e ON e.id = c.episode_id
             WHERE e.slug = ? AND c.approved = 1 ORDER BY c.id DESC LIMIT 100',
            [is_string($_GET['episode'] ?? null) ? $_GET['episode'] : '']
        )->fetchAll()]);
    }
    if ($method !== 'POST') {
        header('Allow: GET, POST');
        answer(405, ['error' => 'Use GET or POST.']);
    }
    $body = sent();
    $text = fn(string $field) => is_string($body[$field] ?? null) && preg_match('//u', $body[$field]) ? trim($body[$field]) : '';
    [$name, $comment] = [$text('name'), $text('text')];
    if ($name === '' || $comment === '' || ($body['leave_empty'] ?? '') !== '') {
        answer(400, ['error' => 'Please fill in your name and your comment.']);
    }
    if (iconv_strlen($name, 'UTF-8') > 60 || iconv_strlen($comment, 'UTF-8') > 1000) {
        answer(400, ['error' => 'That is too long. Please make it shorter.']);
    }
    $episode = run('SELECT e.id, e.title FROM episodes e JOIN programmes p ON p.id = e.programme_id WHERE e.slug = ? AND ' . OUT, [$text('episode')])->fetch();
    if (!$episode) {
        answer(404, ['error' => 'This episode is not here any more.']);
    }
    if (too_many('comment', 20, 3600)) { // many phones can share one address
        answer(429, ['error' => 'Too many comments came from your network. Please try again in an hour.']);
    }
    run('INSERT INTO comments (episode_id, name, text, created_at) VALUES (?, ?, ?, NOW())', [$episode['id'], $name, $comment]);
    queue_push('team', 'A new comment', 'Read it, and choose if it may show on the site.', 'admin/#/comments');
    answer(201, ['ok' => true]);
});
