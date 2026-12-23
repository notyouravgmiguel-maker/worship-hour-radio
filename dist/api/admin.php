<?php
/**
 * Everything the admin manages. Signed-in admins only.
 *   GET                               numbers for the overview
 *   GET  ?list=episodes[&id=3]        the whole list, or one
 *   POST ?list=episodes        {...}  add one; answers with it
 *   POST ?list=episodes&id=3   {...}  change only the fields that are sent; answers with it
 *   POST ?list=episodes&id=3   {"delete": true}
 * Only GET and POST: some hosts block PUT and DELETE.
 * shortcut: lists come whole, add pages when one passes a few thousand rows.
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';
require __DIR__ . '/mail.php';

// Field => [kind, longest, is it required?]
const LISTS = [
    'programmes' => ['order' => 'sort_order, id', 'fields' => [
        'name' => ['text', 100, true], 'line' => ['text', 255], 'cover' => ['file', 500, true], 'photo' => ['file', 500], 'need' => ['text', 100], 'active' => ['yes_no'], 'sort_order' => ['number'],
    ]],
    'episodes' => ['order' => 'published_at DESC, id DESC', 'fields' => [
        'programme_id' => ['number', 0, true], 'slug' => ['slug', 100, true], 'title' => ['text', 200, true], 'notes' => ['text', 16000, true], 'transcript' => ['text', 500000],
        'cover' => ['file', 500], 'audio' => ['file', 500, true], 'bytes' => ['number'], 'seconds' => ['number', 0, true], 'links' => ['links'],
        'published' => ['yes_no'], 'published_at' => ['time'], 'announced' => ['yes_no'],
    ]],
    'events' => ['order' => 'date, id', 'fields' => [
        'name' => ['text', 150, true], 'date' => ['day', 0, true], 'text' => ['text', 500, true], 'verse' => ['text', 100], 'place' => ['text', 200], 'link' => ['url', 500], 'signup' => ['yes_no'], 'announced' => ['yes_no'],
    ]],
    'testimonies' => ['order' => 'sort_order, id', 'fields' => [
        'name' => ['text', 100, true], 'source' => ['text', 100], 'text' => ['text', 600, true], 'agreed' => ['yes', 0, true], 'sort_order' => ['number'],
    ]],
    'releases' => ['order' => 'id DESC', 'fields' => [
        'minister' => ['text', 150, true], 'song' => ['text', 200, true], 'contact' => ['text', 200], 'signed_on' => ['day_or_none'], 'form_note' => ['text', 500],
        'worldwide' => ['yes_no'], 'sync' => ['yes_no'], 'episode_id' => ['number_or_none'],
    ]],
    'bible_plan' => ['order' => 'id', 'fixed' => true, 'fields' => ['reading' => ['text', 200, true], 'episode_id' => ['number_or_none']]],
    'tracks' => ['order' => 'name, id', 'fields' => [
        'name' => ['text', 150, true], 'audio' => ['file', 500, true], 'bytes' => ['number'], 'seconds' => ['number', 0, true], 'licence' => ['text', 500, true],
    ]],
    // Headings, texts, photos and switches. What fits in value depends on the row's kind
    'words' => ['order' => 'id', 'fixed' => true, 'fields' => ['value' => ['text', 1000]]],
    // Written by visitors: the admin can tick them off and delete them, not rewrite them
    'messages' => ['order' => 'handled, id DESC', 'no_adding' => true, 'fields' => ['handled' => ['yes_no']]],
    // Written by listeners: shown once the admin says yes
    'comments' => ['order' => 'approved, id DESC', 'no_adding' => true, 'fields' => ['approved' => ['yes_no'], 'reply' => ['text', 1000]]],
    // They sign up themselves. The admin can correct an answer, such as one given by phone
    'guests' => ['order' => 'coming DESC, id DESC', 'no_adding' => true, 'fields' => ['coming' => ['yes_no']]],
    // Can be removed, not added: only the owner of an address can put it on the list
    'subscribers' => ['order' => 'id DESC', 'no_adding' => true, 'fields' => []],
    'site' => ['order' => 'id', 'fixed' => true, 'fields' => [
        'spotify' => ['url', 500], 'applepodcasts' => ['url', 500], 'amazonmusic' => ['url', 500], 'youtube' => ['url', 500],
        'whatsapp' => ['digits', 15], 'whatsapp_channel' => ['url', 500], 'instagram' => ['url', 500], 'facebook' => ['url', 500], 'tiktok' => ['url', 500], 'podcast_name' => ['text', 100], 'podcast_about' => ['text', 4000], 'email' => ['email', 254], 'podcast_cover' => ['file', 500], 'story' => ['text', 16000], 'people' => ['people'],
    ]],
];

function is_text($value, int $max): bool
{
    return is_string($value) && preg_match('//u', $value) && iconv_strlen($value, 'UTF-8') <= $max;
}
function is_url($value, int $max = 500): bool
{
    return is_text($value, $max) && preg_match('~^https?://~i', $value) && filter_var($value, FILTER_VALIDATE_URL);
}
/** An uploaded file's address, or a path on the site itself */
function is_file_path($value, int $max = 500): bool
{
    return is_url($value, $max) || (is_text($value, $max) && preg_match('~^[\w-][\w./-]*$~D', $value) && strpos($value, '..') === false);
}
function is_day($value): bool
{
    return is_string($value) && preg_match('/^(\d{4})-(\d\d)-(\d\d)$/D', $value, $d) && $d[1] >= 1000 && checkdate((int) $d[2], (int) $d[3], (int) $d[1]);
}

/** The value as the database wants it. Throws DomainException when it is not acceptable. */
function checked(string $field, array $rule, $value)
{
    [$kind, $max, $required] = $rule + [1 => 0, 2 => false];
    $value = is_string($value) ? trim($value) : $value;
    if ($required && ($value === '' || $value === null)) {
        throw new DomainException("Please fill in: $field.");
    }
    $good = false;
    switch ($kind) {
        case 'text':
            $good = is_text($value, $max);
            break;
        case 'slug':
            $good = is_text($value, $max) && preg_match('/^[a-z0-9]+(-[a-z0-9]+)*$/D', $value);
            break;
        case 'file':
            $good = $value === '' || is_file_path($value, $max);
            break;
        case 'url':
            $good = $value === '' || is_url($value, $max);
            break;
        case 'email':
            $good = $value === '' || (is_text($value, $max) && filter_var($value, FILTER_VALIDATE_EMAIL));
            break;
        case 'digits':
            $good = $value === '' || (is_string($value) && preg_match("/^[1-9]\\d{6,{$max}}$/D", $value) && strlen($value) <= $max);
            break;
        case 'yes': // a testimony cannot be saved without the person's permission
            $good = in_array($value, [true, 1], true);
            $value = 1;
            break;
        case 'yes_no':
            $good = in_array($value, [true, false, 0, 1], true);
            $value = $good ? (int) $value : $value;
            break;
        case 'on_off':
            $good = in_array($value, ['on', 'off'], true);
            break;
        case 'color': // goes into the pages and emails as it is
            $good = is_string($value) && preg_match('/^#[0-9a-f]{6}$/D', $value);
            break;
        case 'order':
            $good = is_string($value) && strlen($value) <= 500 && preg_match('/^[a-z]+(,[a-z]+)*$/D', $value);
            break;
        case 'number_or_none':
        case 'number':
            $good = ($kind === 'number_or_none' && $value === null) || (is_int($value) && $value >= 0 && $value <= 2147483647);
            break;
        case 'day_or_none':
        case 'day':
            $good = ($kind === 'day_or_none' && $value === null) || is_day($value);
            break;
        case 'time': // also as a browser's date and time box writes it
            $good = is_string($value) && preg_match('/^(\S{10})[T ]([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/D', $value, $t) && is_day($t[1]);
            $value = $good ? str_replace('T', ' ', $value) : $value;
            break;
        case 'links':
            $good = is_array($value) && !array_diff_key($value, array_flip(['spotify', 'applepodcasts', 'amazonmusic', 'youtube'])) && count(array_filter($value, 'is_url')) === count($value);
            $value = $good ? ($value ? json_encode($value, JSON_UNESCAPED_SLASHES) : null) : $value;
            break;
        case 'people':
            $good = is_array($value) && array_values($value) === $value && count($value) <= 50;
            foreach ($good ? $value : [] as $person) {
                $good = $good && is_array($person) && !array_diff_key($person, ['name' => 1, 'role' => 1, 'photo' => 1])
                    && is_text($person['name'] ?? null, 100) && $person['name'] !== '' && is_text($person['role'] ?? null, 150)
                    && (($person['photo'] ?? '') === '' || is_file_path($person['photo']));
            }
            $value = $good ? json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : $value;
            break;
    }
    if (!$good) {
        throw new DomainException("This does not look right: $field.");
    }
    return $value;
}

function rows(string $list, ?int $id = null): array
{
    $rows = run("SELECT * FROM `$list`" . ($id === null ? ' ORDER BY ' . LISTS[$list]['order'] : ' WHERE id = ?'), $id === null ? [] : [$id])->fetchAll();
    foreach ($rows as &$row) {
        unset($row['token']);
        if ($list === 'events') {
            $row += array_map('intval', run('SELECT COALESCE(SUM(IF(coming, people, 0)), 0) AS coming, COUNT(IF(coming, NULL, 1)) AS not_coming FROM guests WHERE event_id = ?', [$row['id']])->fetch());
        }
        if ($list === 'comments') {
            $row += run('SELECT title AS episode, slug FROM episodes WHERE id = ?', [$row['episode_id']])->fetch();
        }
        foreach (['links', 'people'] as $field) {
            if (is_string($row[$field] ?? null)) { // a guest's people is a number
                $row[$field] = json_decode($row[$field]);
            }
        }
    }
    return $rows;
}

function save(string $list, ?int $id, array $body): int
{
    $fields = LISTS[$list]['fields'];
    if ($list === 'words') {
        $fields['value'] = ['text' => ['text', 1000], 'photo' => ['file', 500], 'switch' => ['on_off'], 'color' => ['color'], 'order' => ['order']][rows($list, $id)[0]['kind']];
    }
    if ($unknown = array_diff_key($body, $fields)) {
        throw new DomainException('There is no field called ' . key($unknown) . '.');
    }
    $values = [];
    foreach ($fields as $field => $rule) {
        if (array_key_exists($field, $body)) {
            $values[$field] = checked($field, $rule, $body[$field]);
        } elseif ($id === null && ($rule[2] ?? false)) {
            throw new DomainException("Please fill in: $field.");
        }
    }
    if (!$values) {
        throw new DomainException('There is nothing to save.');
    }
    if ($list === 'events' && isset($values['date'])) {
        $values['reminded'] = 0; // on another day it needs its reminder again
    }
    $columns = array_keys($values);
    if ($id === null) {
        run("INSERT INTO `$list` (`" . implode('`, `', $columns) . '`) VALUES (' . implode(', ', array_fill(0, count($columns), '?')) . ')', array_values($values));
        return (int) db()->lastInsertId();
    }
    run("UPDATE `$list` SET `" . implode('` = ?, `', $columns) . '` = ? WHERE id = ?', array_merge(array_values($values), [$id]));
    return $id;
}

guarded(function () {
    admin_only();
    $list = $_GET['list'] ?? null;
    $method = $_SERVER['REQUEST_METHOD'];

    if ($list === null && $method === 'GET') {
        $numbers = run(
            'SELECT (SELECT COUNT(*) FROM episodes e JOIN programmes p ON p.id = e.programme_id WHERE ' . OUT . ") AS episodes_out,
                (SELECT COUNT(*) FROM episodes WHERE published = 1 AND published_at > NOW()) AS scheduled,
                (SELECT COUNT(*) FROM episodes WHERE published = 0) AS drafts,
                (SELECT COUNT(*) FROM programmes WHERE active = 1) AS programmes,
                (SELECT COUNT(*) FROM messages WHERE handled = 0) AS new_messages,
                (SELECT COUNT(*) FROM comments WHERE approved = 0) AS new_comments,
                (SELECT COUNT(*) FROM subscribers WHERE confirmed_at IS NOT NULL) AS subscribers,
                (SELECT COUNT(*) FROM emails WHERE sent_at IS NULL AND tries < 8) AS emails_waiting,
                (SELECT COUNT(*) FROM emails WHERE sent_at IS NULL AND tries >= 8) AS emails_lost,
                (SELECT error FROM emails WHERE error <> '' ORDER BY id DESC LIMIT 1) AS email_error,
                (SELECT COUNT(*) FROM episodes WHERE slug LIKE 'sample-%') AS samples,
                (SELECT CAST(COALESCE(SUM(bytes), 0) AS UNSIGNED) FROM episodes) AS audio_bytes"
        )->fetch();
        // The bell: what came in lately, newest first
        $recent = run(
            "(SELECT 'message' AS kind, form AS what, name AS who, id AS about, received_at AS at FROM messages ORDER BY received_at DESC LIMIT 20)
             UNION ALL (SELECT IF(g.coming, 'coming', 'not_coming'), e.name, g.name, e.id, g.signed_at FROM guests g JOIN events e ON e.id = g.event_id ORDER BY g.signed_at DESC LIMIT 20)
             UNION ALL (SELECT 'comment', e.title, c.name, c.id, c.created_at FROM comments c JOIN episodes e ON e.id = c.episode_id ORDER BY c.created_at DESC LIMIT 20)
             UNION ALL (SELECT 'joined', '', email, id, confirmed_at FROM subscribers WHERE confirmed_at IS NOT NULL ORDER BY confirmed_at DESC LIMIT 20)
             ORDER BY at DESC LIMIT 20"
        )->fetchAll();
        $ran = @filemtime(data_folder() . '/mail-ran.txt');
        answer(200, $numbers + ['recent' => $recent, 'feed_readers' => (object) json_decode((string) @file_get_contents(data_folder() . '/feed-readers.json'), true), 'open' => site_is_open(), 'launched' => (bool) run('SELECT launched FROM site')->fetchColumn(), 'timer_ready' => $ran && time() - $ran < 900] + ['email_ready' => senders() !== [], 'uploads_ready' => is_writable(is_dir(dirname(__DIR__) . '/media') ? dirname(__DIR__) . '/media' : dirname(__DIR__))]);
    }
    if (!is_string($list) || !isset(LISTS[$list])) {
        answer(404, ['error' => 'There is no such list.']);
    }
    $id = null;
    if (isset($_GET['id'])) {
        $id = filter_var($_GET['id'], FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($id === false || !rows($list, $id)) {
            answer(404, ['error' => 'This does not exist any more.']);
        }
    }

    if ($method === 'GET') {
        answer(200, $id === null ? ['rows' => rows($list)] : rows($list, $id)[0]);
    }
    if ($method !== 'POST') {
        answer(405, ['error' => 'Use GET or POST.']);
    }
    $body = sent();
    $fixed = LISTS[$list]['fixed'] ?? false;
    try {
        if (($body['delete'] ?? null) === true && $id !== null) {
            if ($fixed) {
                throw new DomainException('This one can be changed, not deleted.');
            }
            run("DELETE FROM `$list` WHERE id = ?", [$id]); // an episode's uploaded files stay where they are
            answer(200, ['ok' => true]);
        }
        if ($id === null && ($fixed || (LISTS[$list]['no_adding'] ?? false))) {
            throw new DomainException('Nothing can be added here.');
        }
        $saved = save($list, $id, $body);
        answer($id === null ? 201 : 200, rows($list, $saved)[0]);
    } catch (DomainException $e) {
        answer(400, ['error' => $e->getMessage()]);
    } catch (PDOException $e) {
        $why = [
            1062 => 'Another one already has that name or address.',
            1451 => 'It still has episodes. Move or delete them first, or turn it off.',
            1452 => 'The programme or episode you chose does not exist.',
        ][$e->errorInfo[1] ?? 0] ?? null;
        if ($why === null) {
            throw $e;
        }
        answer(409, ['error' => $why]);
    }
});
