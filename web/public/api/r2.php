<?php
declare(strict_types=1);

/**
 * A web address that allows one request to private storage for a while (AWS Signature Version 4, which Backblaze B2 and Cloudflare R2 use).
 * $headers are the ones the request must carry, lower case. $path is already URL-encoded.
 */
function signed_url(string $method, string $host, string $path, array $headers, string $key, string $secret, string $region = 'auto', int $lasts = 3600, ?int $now = null): string
{
    $time = gmdate('Ymd\THis\Z', $now ?? time());
    $scope = substr($time, 0, 8) . "/$region/s3/aws4_request";
    $headers['host'] = $host;
    ksort($headers);
    $names = implode(';', array_keys($headers));
    $query = http_build_query([
        'X-Amz-Algorithm' => 'AWS4-HMAC-SHA256',
        'X-Amz-Credential' => "$key/$scope",
        'X-Amz-Date' => $time,
        'X-Amz-Expires' => $lasts,
        'X-Amz-SignedHeaders' => $names,
    ], '', '&', PHP_QUERY_RFC3986);
    $lines = '';
    foreach ($headers as $name => $value) {
        $lines .= "$name:$value\n";
    }
    $request = "$method\n$path\n$query\n$lines\n$names\nUNSIGNED-PAYLOAD";
    $signing = "AWS4$secret";
    foreach (explode('/', $scope) as $part) {
        $signing = hash_hmac('sha256', $part, $signing, true);
    }
    $signature = hash_hmac('sha256', "AWS4-HMAC-SHA256\n$time\n$scope\n" . hash('sha256', $request), $signing);
    return "https://$host$path?$query&X-Amz-Signature=$signature";
}

/** Is this bucket filled in in worship-hour.env? */
function storage_ready(string $bucket_setting): bool
{
    $s = settings();
    return ($s['r2_key'] ?? '') !== '' && ($s['r2_secret'] ?? '') !== '' && ($s[$bucket_setting] ?? '') !== '' && (($s['r2_host'] ?? '') !== '' || ($s['r2_account'] ?? '') !== '');
}

/** An address to PUT one file to. r2_host is for Backblaze, s3.<region>.backblazeb2.com. Without it: Cloudflare R2. */
function storage_url(string $bucket_setting, string $key, string $type): string
{
    $s = settings();
    $host = ($s['r2_host'] ?? '') ?: "{$s['r2_account']}.r2.cloudflarestorage.com";
    $region = preg_match('/^s3\.([a-z0-9-]+)\./', $host, $m) ? $m[1] : 'auto';
    return signed_url('PUT', $host, "/{$s[$bucket_setting]}/$key", ['content-type' => $type], $s['r2_key'], $s['r2_secret'], $region);
}

/** Copies a file to the storage. Throws when that did not work. */
function store(string $bucket_setting, string $key, string $type, string $file): void
{
    $url = storage_url($bucket_setting, $key, $type);
    if ($pretend = getenv('WORSHIP_STORAGE')) { // api.test.php
        $url = preg_replace('~^https://[^/]+~', $pretend, $url);
    }
    set_time_limit(0);
    $open = fopen($file, 'rb');
    $request = curl_init($url);
    curl_setopt_array($request, [CURLOPT_UPLOAD => true, CURLOPT_INFILE => $open, CURLOPT_INFILESIZE => filesize($file), CURLOPT_HTTPHEADER => ["Content-Type: $type", 'Expect:'], CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => 900]);
    $said = (string) curl_exec($request);
    fclose($open);
    $status = curl_getinfo($request, CURLINFO_HTTP_CODE);
    if ($status !== 200) {
        preg_match('~<Message>(.*?)</Message>~s', $said, $why);
        throw new RuntimeException("The storage did not take $key (status $status) " . ($why[1] ?? curl_error($request)));
    }
}
