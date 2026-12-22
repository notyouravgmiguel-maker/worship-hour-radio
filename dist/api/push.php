<?php
/**
 * Notifications on phones and computers (Web Push, RFC 8291 and 8292). They wait in the pushes table until send-mail.php sends them.
 * Only code shared by other scripts: opened from the web it says nothing.
 */
declare(strict_types=1);

require_once __DIR__ . '/db.php';

// The bits mean nothing for this kind of key, but PHP refuses to start without them
const KEYS = ['config' => __DIR__ . '/openssl.cnf', 'curve_name' => 'prime256v1', 'private_key_type' => OPENSSL_KEYTYPE_EC, 'private_key_bits' => 2048];
// The browsers' own services. Visitors send us these addresses, so the server must not call just any address
const PUSH_HOSTS = '~^https://([a-z0-9-]+\.)*(fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com|push\.apple\.com)/~D';

function url64(string $raw): string
{
    return rtrim(strtr(base64_encode($raw), '+/', '-_'), '=');
}
function raw64($text): string
{
    return is_string($text) ? (string) base64_decode(strtr($text, '-_', '+/'), true) : '';
}

/** A public key as browsers write it: 65 bytes */
function raw_public($key): string
{
    $ec = openssl_pkey_get_details($key)['ec'];
    return "\4" . str_pad($ec['x'], 32, "\0", STR_PAD_LEFT) . str_pad($ec['y'], 32, "\0", STR_PAD_LEFT);
}
function public_pem(string $raw): string
{
    return "-----BEGIN PUBLIC KEY-----\n" . chunk_split(base64_encode(hex2bin('3059301306072a8648ce3d020106082a8648ce3d030107034200') . $raw), 64, "\n") . "-----END PUBLIC KEY-----\n";
}

/** Our own key: phones only take notifications signed with the one they said yes to. Made once, kept out of reach from the web. */
function push_key(): string
{
    $file = data_folder() . '/push-key.pem';
    if (!is_file($file)) {
        $key = openssl_pkey_new(KEYS);
        if (!$key || !openssl_pkey_export($key, $pem, null, KEYS)) {
            throw new RuntimeException('Could not make a key: ' . openssl_error_string());
        }
        $open = @fopen($file, 'x'); // two visitors at once: the first one wins
        if ($open) {
            chmod($file, 0600);
            fwrite($open, $pem);
            fclose($open);
        }
    }
    return (string) file_get_contents($file);
}

/** Only the phone itself can read it. $key and $salt are new for every message; the test gives its own. */
function encrypt_push(string $text, string $theirs, string $auth, $key = null, ?string $salt = null): string
{
    $key = $key ?? openssl_pkey_new(KEYS);
    $salt = $salt ?? random_bytes(16);
    $secret = openssl_pkey_derive(public_pem($theirs), $key);
    if ($secret === false) {
        throw new RuntimeException('This device sent a key that is not right');
    }
    $ours = raw_public($key);
    $mix = fn(string $what, string $with) => hash_hmac('sha256', $what, $with, true);
    $start = $mix($mix("WebPush: info\0$theirs$ours\1", $mix(str_pad($secret, 32, "\0", STR_PAD_LEFT), $auth)), $salt);
    $sealed = openssl_encrypt("$text\2", 'aes-128-gcm', substr($mix("Content-Encoding: aes128gcm\0\1", $start), 0, 16), OPENSSL_RAW_DATA, substr($mix("Content-Encoding: nonce\0\1", $start), 0, 12), $tag);
    return $salt . pack('N', 4096) . chr(65) . $ours . $sealed . $tag;
}

/** Says to the browser's service who we are */
function push_signature(string $endpoint): string
{
    preg_match('~^https://[^/]+~', $endpoint, $host);
    $said = url64('{"typ":"JWT","alg":"ES256"}') . '.' . url64(json_encode(['aud' => $host[0], 'exp' => time() + 43200, 'sub' => site_url()], JSON_UNESCAPED_SLASHES));
    openssl_sign($said, $der, push_key(), OPENSSL_ALGO_SHA256);
    // Two numbers, each written with its length in front. The service wants them as 32 bytes each
    $first = ord($der[3]);
    $numbers = [substr($der, 4, $first), substr($der, 6 + $first)];
    $signature = implode('', array_map(fn($n) => str_pad(ltrim($n, "\0"), 32, "\0", STR_PAD_LEFT), $numbers));
    return "vapid t=$said." . url64($signature) . ', k=' . url64(raw_public(openssl_pkey_get_private(push_key())));
}

/** @param string $audience news (listeners who said yes) or team. Never stops what the visitor was doing. */
function queue_push(string $audience, string $title, string $body, string $link): void
{
    try {
        run('INSERT INTO pushes (audience, title, body, link) VALUES (?, ?, ?, ?)', [$audience, iconv_substr($title, 0, 150, 'UTF-8'), iconv_substr($body, 0, 300, 'UTF-8'), site_url() . $link]);
    } catch (Throwable $e) {
        error_log('Worship Hour notifications: ' . $e->getMessage());
    }
}

/** Sends what is waiting, for about $seconds. shortcut: a phone whose service is down misses that one, add tries when people notice. */
function deliver_pushes(int $seconds): void
{
    $until = time() + $seconds;
    run('DELETE FROM pushes WHERE created_at < NOW() - INTERVAL 1 DAY'); // old news
    while (time() < $until && ($push = run('SELECT * FROM pushes ORDER BY id LIMIT 1')->fetch())) {
        $devices = run('SELECT * FROM devices WHERE id > ? AND ' . ($push['audience'] === 'team' ? 'admin_id IS NOT NULL' : 'news = 1') . ' ORDER BY id LIMIT 50', [$push['last_device']])->fetchAll();
        if (!$devices) {
            run('DELETE FROM pushes WHERE id = ?', [$push['id']]);
            continue;
        }
        // Counted before sending: nobody gets it twice
        run('UPDATE pushes SET last_device = ? WHERE id = ?', [end($devices)['id'], $push['id']]);
        $text = json_encode(['title' => $push['title'], 'body' => $push['body'], 'link' => $push['link']], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        $all = curl_multi_init();
        $calls = $gone = [];
        foreach ($devices as $d) {
            try {
                $body = encrypt_push($text, raw64($d['p256dh']), raw64($d['auth']));
            } catch (RuntimeException $e) {
                $gone[] = $d['id'];
                continue;
            }
            $url = ($pretend = getenv('WORSHIP_STORAGE')) ? preg_replace('~^https://[^/]+~', $pretend, $d['endpoint']) : $d['endpoint']; // api.test.php
            $calls[$d['id']] = curl_init($url);
            curl_setopt_array($calls[$d['id']], [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $body, CURLOPT_RETURNTRANSFER => true, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_TIMEOUT => 10,
                CURLOPT_HTTPHEADER => ['Content-Type: application/octet-stream', 'Content-Encoding: aes128gcm', 'TTL: 86400', 'Authorization: ' . push_signature($d['endpoint'])]]);
            curl_multi_add_handle($all, $calls[$d['id']]);
        }
        do {
            curl_multi_exec($all, $busy);
            $busy && curl_multi_select($all, 1.0);
        } while ($busy);
        foreach ($calls as $id => $call) {
            $status = curl_getinfo($call, CURLINFO_HTTP_CODE);
            if ($status === 404 || $status === 410) { // turned off, or the phone is gone
                $gone[] = $id;
            } elseif ($status < 200 || $status > 299) {
                error_log("Worship Hour notifications: status $status " . curl_error($call));
            }
        }
        if ($gone) {
            run('DELETE FROM devices WHERE id IN (' . implode(', ', array_map('intval', $gone)) . ')');
        }
    }
}
