<?php
/** The Bible reading plan: 365 days, each with its recording once that is out. */
declare(strict_types=1);

require __DIR__ . '/db.php';

guarded(function () {
    header('Cache-Control: no-cache');
    answer(200, ['days' => run(
        'SELECT b.id AS day, b.reading, o.slug AS episode
         FROM bible_plan b LEFT JOIN
              (SELECT e.id, e.slug FROM episodes e JOIN programmes p ON p.id = e.programme_id WHERE ' . OUT . ') o ON o.id = b.episode_id
         ORDER BY b.id'
    )->fetchAll()]);
});
