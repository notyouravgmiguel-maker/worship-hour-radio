<?php
/**
 * Takes files from a signed-in admin and keeps them in media/ on this hosting.
 *   POST {type, size, name}  ->  {key, part}
 *   Then the file as a form in parts of that many bytes, in order: key, size, from, part. The last one gives {url, copied}.
 * With a bucket in worship-hour.env each file is also copied there. With r2_public too, listeners get it from there
 * and it does not stay on the hosting. copied is false when the storage did not take it; then it stays here.
 */
declare(strict_types=1);

require __DIR__ . '/auth.php';
require __DIR__ . '/r2.php';

const MB = 1048576;
// Type => [folder, ending, largest]
const TYPES = [
    'audio/mpeg' => ['audio', 'mp3', 500 * MB],
    'audio/mp4' => ['audio', 'm4a', 500 * MB],
    'image/jpeg' => ['images', 'jpg', 10 * MB],
    'image/png' => ['images', 'png', 10 * MB],
    'image/webp' => ['images', 'webp', 10 * MB],
];

const PART = 1572864; // PHP takes 2 MB at a time unless the host says otherwise

function take_part(): void
{
    if (!in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['same-origin', 'none'], true)) {
        answer(403, ['error' => 'Please send this from our own site.']);
    }
    $key = $_POST['key'] ?? null;
    $size = filter_var($_POST['size'] ?? null, FILTER_VALIDATE_INT);
    $from = filter_var($_POST['from'] ?? null, FILTER_VALIDATE_INT);
    $part = $_FILES['part'];
    if (!is_string($key) || !preg_match('~^(audio|images)/\d{4}/\d\d/(?:[a-z0-9-]{1,60}-)?([0-9a-f]{12})\.(mp3|m4a|jpg|png|webp)$~D', $key, $m)
        || $size === false || $size < 1 || $size > ($m[1] === 'audio' ? 500 : 10) * MB
        || $from === false || $from < 0 || is_array($part['error']) || $part['error'] !== UPLOAD_ERR_OK || $part['size'] < 1 || $from + $part['size'] > $size) {
        answer(400, ['error' => 'A part of the file did not arrive well. Please try again.']);
    }
    $file = dirname(__DIR__) . "/media/$key";
    $waiting = data_folder() . "/upload-$m[2].part"; // out of reach from the web until it is complete
    $to = $from + $part['size'];
    $have = is_file($waiting) ? filesize($waiting) : (is_file($file) ? filesize($file) : 0);
    // The answer to a part can get lost. Then the browser sends it again
    if ($have !== $to) {
        if ($have !== $from || is_file($file)) {
            answer(409, ['error' => 'The parts did not arrive in order. Please try again.']);
        }
        if (file_put_contents($waiting, file_get_contents($part['tmp_name']), FILE_APPEND) !== $part['size']) {
            @unlink($waiting);
            answer(507, ['error' => 'The hosting is full. Delete something in cPanel, then try again.']);
        }
    }
    if ($to === $size && !is_file($file)) {
        if ((!is_dir(dirname($file)) && !mkdir(dirname($file), 0755, true)) || !rename($waiting, $file)) {
            throw new RuntimeException("Could not keep $file");
        }
        chmod($file, 0644);
    }
    if ($to !== $size) {
        answer(200, ['have' => $to]);
    }
    $copied = null;
    $url = "media/$key";
    if (storage_ready('r2_bucket')) {
        try {
            store('r2_bucket', $url, array_search($m[3], array_map(fn($t) => $t[1], TYPES), true), $file);
            $copied = true;
            $public = rtrim(settings()['r2_public'] ?? '', '/');
            if ($public !== '') {
                unlink($file);
                $url = "$public/$url";
            }
        } catch (RuntimeException $e) {
            error_log('Worship Hour: ' . $e->getMessage());
            $copied = false;
        }
    }
    answer(200, ['have' => $to, 'url' => $url, 'copied' => $copied]);
}

guarded(function () {
    admin_only();
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        answer(405, ['error' => 'Use POST.']);
    }
    if (isset($_FILES['part'])) {
        take_part();
    }
    $body = sent();
    $type = $body['type'] ?? null;
    $size = $body['size'] ?? null;
    if (!is_string($type) || !isset(TYPES[$type])) {
        answer(400, ['error' => 'Use an MP3 or M4A recording, or a JPG, PNG or WebP picture.']);
    }
    [$folder, $ending, $largest] = TYPES[$type];
    if (!is_int($size) || $size < 1 || $size > $largest) {
        answer(400, ['error' => 'The file can be at most ' . $largest / MB . ' MB.']);
    }
    // A readable name for people who download it, and a random part so nothing is ever overwritten
    $name = strtolower(pathinfo(is_string($body['name'] ?? null) ? $body['name'] : '', PATHINFO_FILENAME));
    $name = substr(trim((string) preg_replace('/[^a-z0-9]+/', '-', $name), '-'), 0, 60);
    $key = "$folder/" . gmdate('Y/m') . '/' . ($name === '' ? '' : "$name-") . bin2hex(random_bytes(6)) . ".$ending";

    foreach (glob(data_folder() . '/upload-*.part') as $old) {
        if (filemtime($old) < time() - 86400) { // given up halfway
            @unlink($old);
        }
    }
    answer(200, ['key' => $key, 'part' => PART]);
});
