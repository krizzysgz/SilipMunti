<?php
declare(strict_types=1);
require_once __DIR__ . '/../system/core.php';

/** Return remaining seconds when blocked; one bounded file per hash shard. */
function sm_ai_rate_check(string $directory, string $identity, int $now, int $limit = 30, int $window = 60): int
{
    $hash = hash('sha256', $identity);
    $path = $directory . '/ai-rate-' . substr($hash, 0, 2) . '.json';
    $fp = @fopen($path, 'c+');
    if (!$fp) throw new RuntimeException('AI counter unavailable.');
    try {
        if (!flock($fp, LOCK_EX)) throw new RuntimeException('AI counter lock unavailable.');
        $raw = stream_get_contents($fp, 131073);
        if ($raw === false || strlen($raw) > 131072) throw new RuntimeException('AI counter too large.');
        $bucket = $raw === '' ? [] : json_decode($raw, true, 8, JSON_THROW_ON_ERROR);
        if (!is_array($bucket)) throw new RuntimeException('Invalid AI counter.');
        foreach ($bucket as $key => $entry) {
            if (!is_array($entry) || !isset($entry['until'], $entry['count']) || $entry['until'] <= $now) unset($bucket[$key]);
        }
        if (!isset($bucket[$hash]) && count($bucket) >= 512) return $window;
        $entry = $bucket[$hash] ?? ['until' => $now + $window, 'count' => 0];
        if ($entry['count'] >= $limit) return max(1, $entry['until'] - $now);
        $entry['count']++;
        $bucket[$hash] = $entry;
        $encoded = json_encode($bucket, JSON_THROW_ON_ERROR);
        if (!rewind($fp) || !ftruncate($fp, 0) || fwrite($fp, $encoded) !== strlen($encoded) || !fflush($fp)) {
            throw new RuntimeException('AI counter write failed.');
        }
        return 0;
    } finally { flock($fp, LOCK_UN); fclose($fp); }
}

function sm_limit_public_ai(): void
{
    try {
        // Never trust forwarded addresses supplied by a caller.
        $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');
        if (!filter_var($ip, FILTER_VALIDATE_IP)) $ip = 'unknown';
        $key = env_value('APP_SECURITY_KEY', '');
        if (strlen($key) < 32) throw new RuntimeException('AI rate limiter key unavailable.');
        $wait = sm_ai_rate_check(sm_private(), hash_hmac('sha256', $ip, $key), time());
        if ($wait > 0) {
            header('Retry-After: ' . $wait);
            sm_response(['success' => false, 'message' => 'Too many AI requests. Please try again shortly.'], 429);
        }
    } catch (Throwable $exception) {
        error_log('Public AI rate limiter failed.');
        sm_response(['success' => false, 'message' => 'AI service is temporarily unavailable.'], 503);
    }
}
