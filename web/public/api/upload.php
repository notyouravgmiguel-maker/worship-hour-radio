<?php
/**
 * Lets a signed-in admin's browser send one file straight to R2, so big recordings never pass through PHP.
 *   POST {type, size, name}  ->  {upload_url, url}
 * Then PUT the file to upload_url with the same Content-Type, and save url in the episode.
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

guarded(function () {
    admin_only();
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        answer(405, ['error' => 'Use POST.']);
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

    $url = r2_put_url('r2_bucket', $key, $type);
    $public = rtrim(settings()['r2_public'] ?? '', '/');
    if ($url === null || $public === '') {
        answer(503, ['error' => 'Uploads are not set up yet. Add the R2 lines to worship-hour.env.']);
    }
    answer(200, ['upload_url' => $url, 'url' => "$public/$key"]);
});
