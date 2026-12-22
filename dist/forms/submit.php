<?php
/**
 * Saves what people send with the forms on the site, in the messages table.
 *
 * If the database is down, or not set up yet, it goes into a CSV file in worship-hour-forms/ in the account's
 * home folder instead. That is outside public_html, so nobody can open it from the web.
 *
 * send-mail.php then emails the team. Without a mail account in worship-hour.env, or when the message is in a file,
 * the server itself writes to the addresses in worship-hour-forms/notify.txt.
 */
declare(strict_types=1);

require __DIR__ . '/../api/mail.php';
require __DIR__ . '/../api/push.php';
umask(0077);

// Field => is it required?
const FORMS = [
    'testimony' => ['name' => false, 'contact' => false, 'on_air' => false, 'message' => true, 'on_site' => false],
    'prayer' => ['name' => false, 'contact' => false, 'on_air' => false, 'message' => true],
    'journey' => ['name' => true, 'town' => true, 'contact' => true, 'song' => true, 'link' => false, 'message' => false],
];
const PER_HOUR = 20; // for one address: many phones can share one

function finish(int $status, string $error = ''): void
{
    answer($status, $error === '' ? ['ok' => true] : ['error' => $error]);
}

function save_in_file(string $dir, string $form, array $row): bool
{
    // A cell that starts like this would run as a formula in Excel
    $cells = array_map(fn($value) => preg_match('/^[=+\-@\t\r]/', $value) ? "'" . $value : $value, array_values($row));
    array_unshift($cells, gmdate('Y-m-d H:i') . ' UTC');
    $file = fopen("$dir/$form.csv", 'a');
    if (!$file || !flock($file, LOCK_EX)) {
        return false;
    }
    $new = fstat($file)['size'] === 0;
    $saved = (!$new // the first three bytes tell Excel the file is UTF-8
        || (fwrite($file, "\xEF\xBB\xBF") !== false && fputcsv($file, array_merge(['received'], array_keys($row)), ',', '"', '') !== false))
        && fputcsv($file, $cells, ',', '"', '') !== false
        && fflush($file);
    fclose($file);
    return $saved;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    finish(405, 'This page only receives forms.');
}
if (!in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['same-origin', 'none'], true)) {
    finish(403, 'Please send this from our own site.');
}

$form = $_POST['form'] ?? '';
if (!is_string($form) || !isset(FORMS[$form]) || ($_POST['leave_empty'] ?? '') !== '') {
    finish(400, 'It did not send.');
}

$row = [];
foreach (FORMS[$form] as $field => $required) {
    $value = $_POST[$field] ?? '';
    // In bytes: a letter with accents can take several
    $limit = $field === 'message' ? 20000 : 800;
    if (!is_string($value) || strlen($value) > $limit || !preg_match('//u', $value)) {
        finish(400, 'One of the answers is too long.');
    }
    $row[$field] = trim($value);
    if ($required && $row[$field] === '') {
        finish(400, 'Something is missing. Please fill in every answer that is not optional.');
    }
}

try {
    $dir = data_folder();
    $full = too_many('form', PER_HOUR, 3600);
} catch (Throwable $e) {
    error_log('Worship Hour forms: ' . $e->getMessage());
    finish(500, 'It did not send, because of a problem on our side.');
}
if ($full) {
    finish(429, 'Too many messages came from your network. Please try again in an hour.');
}

$where = "the site's admin";
try {
    run('INSERT INTO messages (form, received_at, `' . implode('`, `', array_keys($row)) . '`) VALUES (?, NOW()' . str_repeat(', ?', count($row)) . ')', array_merge([$form], array_values($row)));
    $saved = true;
    queue_push('team', ['testimony' => 'Someone sent a testimony', 'prayer' => 'Someone asked for prayer', 'journey' => 'Someone wants to be on The Journey'][$form], 'Open the messages to read it.', 'admin/#/messages');
} catch (Throwable $e) {
    error_log('Worship Hour forms: kept in a file, because ' . $e->getMessage());
    $where = "worship-hour-forms/$form.csv in cPanel's File Manager";
    $saved = save_in_file($dir, $form, $row);
}
if (!$saved) {
    error_log("Worship Hour forms: could not write $form.csv");
    finish(500, 'It did not send, because of a problem on our side.');
}

if ($where !== "the site's admin" || !senders()) {
    foreach (preg_split('/\s+/', (string) @file_get_contents("$dir/notify.txt")) as $to) {
        if (filter_var($to, FILTER_VALIDATE_EMAIL)) {
            // Says only that something came: what people write stays off email
            @mail($to, "Worship Hour Radio: new $form form", "Open $where to read it.");
        }
    }
}
finish(200);
