<?php
/**
 * Saves what people send with the forms on the site.
 *
 * Each form has its own CSV file in worship-hour-forms/, in the account's home folder. That is outside
 * public_html, so nobody can open it from the web. Read the files in cPanel's File Manager or in Excel.
 *
 * To get an email when something arrives, put your address in worship-hour-forms/notify.txt.
 */
declare(strict_types=1);

ini_set('display_errors', '0');
umask(0077);
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

// Field => is it required?
const FORMS = [
    'testimony' => ['name' => false, 'contact' => false, 'on_air' => false, 'message' => true],
    'prayer' => ['name' => false, 'contact' => false, 'on_air' => false, 'message' => true],
    'journey' => ['name' => true, 'town' => true, 'contact' => true, 'song' => true, 'link' => false, 'message' => false],
];
const PER_HOUR = 20; // for one address: many phones can share one

function finish(int $status, string $error = ''): void
{
    http_response_code($status);
    echo json_encode($error === '' ? ['ok' => true] : ['error' => $error]);
    exit;
}

function folder(): string
{
    $dir = getenv('WORSHIP_DATA_DIR') ?: '';
    if ($dir === '' && preg_match('~^/home\d*/[^/]+(?=/)~', __DIR__, $home)) {
        $dir = $home[0] . '/worship-hour-forms';
    }
    if ($dir === '' || (!is_dir($dir) && !@mkdir($dir, 0700))) {
        error_log('Worship Hour forms: no folder to save in');
        finish(500, 'It did not send, because of a problem on our side.');
    }
    return $dir;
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

$row = [gmdate('Y-m-d H:i') . ' UTC'];
foreach (FORMS[$form] as $field => $required) {
    $value = $_POST[$field] ?? '';
    // In bytes: a letter with accents can take several
    $limit = $field === 'message' ? 20000 : 800;
    if (!is_string($value) || strlen($value) > $limit || !preg_match('//u', $value)) {
        finish(400, 'One of the answers is too long.');
    }
    $value = trim($value);
    if ($required && $value === '') {
        finish(400, 'Something is missing. Please fill in every answer that is not optional.');
    }
    // A cell that starts like this would run as a formula in Excel
    $row[] = preg_match('/^[=+\-@\t\r]/', $value) ? "'" . $value : $value;
}

$dir = folder();

// Who sent something in the last hour, as scrambled addresses
$recent = fopen("$dir/recent.json", 'c+');
if ($recent && flock($recent, LOCK_EX)) {
    $who = hash('sha256', $dir . ($_SERVER['REMOTE_ADDR'] ?? ''));
    $list = json_decode((string) stream_get_contents($recent), true);
    $list = array_values(array_filter(is_array($list) ? $list : [], fn($entry) => $entry[0] > time() - 3600));
    if (count(array_filter($list, fn($entry) => $entry[1] === $who)) >= PER_HOUR) {
        finish(429, 'Too many messages came from your network. Please try again in an hour.');
    }
    $list[] = [time(), $who];
    ftruncate($recent, 0);
    rewind($recent);
    fwrite($recent, json_encode($list));
    fclose($recent);
}

$file = fopen("$dir/$form.csv", 'a');
$saved = false;
if ($file && flock($file, LOCK_EX)) {
    $start = fstat($file)['size'] === 0 ? "\xEF\xBB\xBF" : ''; // tells Excel the file is UTF-8
    $saved = ($start === ''
        || (fwrite($file, $start) !== false && fputcsv($file, array_merge(['received'], array_keys(FORMS[$form])), ',', '"', '') !== false))
        && fputcsv($file, $row, ',', '"', '') !== false
        && fflush($file);
    fclose($file);
}
if (!$saved) {
    error_log("Worship Hour forms: could not write $form.csv");
    finish(500, 'It did not send, because of a problem on our side.');
}

$to = trim((string) @file_get_contents("$dir/notify.txt"));
if (filter_var($to, FILTER_VALIDATE_EMAIL)) {
    // Says only that something came: what people write stays off email
    @mail($to, "Worship Hour Radio: new $form form", "Open worship-hour-forms/$form.csv in cPanel's File Manager to read it.");
}
finish(200);
