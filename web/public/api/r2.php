<?php
declare(strict_types=1);

/**
 * A web address that allows one request to private storage for a while (AWS Signature Version 4, which Cloudflare R2 uses).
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

/** An address to PUT one file to in an R2 bucket. Null when R2 is not set up in worship-hour.env. */
function r2_put_url(string $bucket_setting, string $key, string $type): ?string
{
    $s = settings();
    foreach (['r2_account', 'r2_key', 'r2_secret', $bucket_setting] as $needed) {
        if (($s[$needed] ?? '') === '') {
            return null;
        }
    }
    return signed_url('PUT', "{$s['r2_account']}.r2.cloudflarestorage.com", "/{$s[$bucket_setting]}/$key", ['content-type' => $type], $s['r2_key'], $s['r2_secret']);
}
