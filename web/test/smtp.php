<?php
// A pretend mail server for api.test.php: php smtp.php <port> <folder>. Keeps each email as mail-1.eml, mail-2.eml...
// A file refuse-<user>.txt in the folder makes it turn that user's password down; refuse-address.txt, every address.
[, $port, $folder] = $argv;
$server = stream_socket_server("tcp://127.0.0.1:$port");
$people = [];
$count = 0;
while (true) {
    $ready = array_merge([$server], array_column($people, 'socket'));
    $none = null;
    stream_select($ready, $none, $none, null);
    foreach ($ready as $socket) {
        if ($socket === $server) {
            $socket = stream_socket_accept($server);
            $people[(int) $socket] = ['socket' => $socket, 'user' => '', 'mail' => null, 'login' => false];
            fwrite($socket, "220 pretend\r\n");
            continue;
        }
        $p = &$people[(int) $socket];
        do {
            $line = fgets($socket);
            if ($line === false) {
                fclose($socket);
                unset($people[(int) $socket]);
                break;
            }
            $word = strtoupper(substr($line, 0, 4));
            if ($p['mail'] !== null) {
                if ($line !== ".\r\n") {
                    $p['mail'] .= $line;
                    continue;
                }
                file_put_contents("$folder/mail-" . ++$count . '.eml', "X-User: {$p['user']}\r\n" . $p['mail']);
                $p['mail'] = null;
                $say = '250 kept';
            } elseif ($p['login']) {
                $p['login'] = false;
                $p['user'] = explode("\0", base64_decode($line))[1];
                $say = file_exists("$folder/refuse-{$p['user']}.txt") ? '535 wrong password' : '235 welcome';
            } elseif ($word === 'EHLO') {
                $say = "250-pretend\r\n250 AUTH PLAIN";
            } elseif ($word === 'AUTH') {
                $p['login'] = true;
                $say = '334 ';
            } elseif ($word === 'DATA') {
                $p['mail'] = '';
                $say = '354 go on';
            } elseif ($word === 'RCPT' && file_exists("$folder/refuse-address.txt")) {
                $say = '550 nobody here';
            } else {
                $say = $word === 'QUIT' ? '221 bye' : '250 ok';
            }
            fwrite($socket, "$say\r\n");
        } while (stream_get_meta_data($socket)['unread_bytes'] > 0);
        unset($p);
    }
}
