<?php
// Pretend storage for api.test.php: php -S 127.0.0.1:<port> storage.php. Keeps the last file, or refuses when refuse-storage.txt is there.
$folder = getenv('WORSHIP_DATA_DIR');
if (file_exists("$folder/refuse-storage.txt")) {
    http_response_code(403);
    exit;
}
file_put_contents("$folder/stored.json", json_encode([$_SERVER['REQUEST_METHOD'], $_SERVER['REQUEST_URI'], $_SERVER['CONTENT_TYPE'] ?? '', base64_encode(file_get_contents('php://input'))]));
