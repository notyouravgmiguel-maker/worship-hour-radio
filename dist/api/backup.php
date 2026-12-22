<?php
/**
 * Saves the whole database to worship-hour-backups/ in the home folder, keeps the newest 8, and
 * copies it to private storage (Backblaze or R2) when r2_backup_bucket is set. Run by a cPanel cron job, never from the web.
 */
declare(strict_types=1);

require __DIR__ . '/db.php';
require __DIR__ . '/r2.php';

if (isset($_SERVER['REQUEST_METHOD'])) {
    answer(404, ['error' => 'Not found.']);
}

try {
    umask(0077); // prayer requests are in here
    $dir = getenv('WORSHIP_BACKUP_DIR') ?: home() . '/worship-hour-backups';
    if (!is_dir($dir) && !mkdir($dir, 0700)) {
        throw new RuntimeException("Could not make $dir");
    }
    $sql = "SET NAMES utf8mb4;\nSET FOREIGN_KEY_CHECKS = 0;\n";
    $db = db();
    $db->exec('START TRANSACTION WITH CONSISTENT SNAPSHOT'); // one moment in time for all tables
    foreach (run('SHOW TABLES')->fetchAll(PDO::FETCH_COLUMN) as $table) {
        $sql .= "\nDROP TABLE IF EXISTS `$table`;\n" . run("SHOW CREATE TABLE `$table`")->fetch(PDO::FETCH_NUM)[1] . ";\n";
        if (in_array($table, ['sessions', 'emails', 'pushes'], true)) {
            continue; // after a restore everyone signs in again, and no old email goes out twice
        }
        foreach (run("SELECT * FROM `$table`") as $row) {
            $values = array_map(fn($value) => $value === null ? 'NULL' : $db->quote((string) $value), $row);
            $sql .= "INSERT INTO `$table` (`" . implode('`, `', array_keys($row)) . '`) VALUES (' . implode(', ', $values) . ");\n";
        }
    }
    $sql .= "\nSET FOREIGN_KEY_CHECKS = 1;\n";

    $name = 'worship-hour-' . gmdate('Y-m-d-His') . '.sql.gz';
    $data = gzencode($sql, 9);
    if (file_put_contents("$dir/$name", $data) !== strlen($data)) {
        throw new RuntimeException("Could not write $dir/$name");
    }
    $all = glob("$dir/worship-hour-*.sql.gz");
    sort($all);
    foreach (array_slice($all, 0, -8) as $old) {
        unlink($old);
    }
    echo "Saved $dir/$name\n";

    if (storage_ready('r2_backup_bucket')) {
        $s = settings();
        if (($s['r2_public'] ?? '') !== '' && $s['r2_backup_bucket'] === ($s['r2_bucket'] ?? '')) {
            throw new RuntimeException('Saved here, but not copied: r2_backup_bucket is the bucket that everyone can read. Use a private one.');
        }
        store('r2_backup_bucket', "backups/$name", 'application/gzip', "$dir/$name");
        echo "Copied to the storage\n";
    }
} catch (Throwable $e) {
    // cPanel emails what a cron job prints
    echo 'The backup failed: ' . $e->getMessage() . "\n";
    exit(1);
}
