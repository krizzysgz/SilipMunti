<?php
declare(strict_types=1);
require_once __DIR__ . '/../system/core.php';
const SM_DOC_MAGIC = "SM-DOC-AESGCM-1\n";
const SM_DOC_LIMIT = 5 * 1024 * 1024;
function sm_document_key(bool $create): string {
    if (!function_exists('openssl_encrypt') || !in_array('aes-256-gcm', openssl_get_cipher_methods(), true)) throw new RuntimeException('Document encryption unavailable.');
    $configured = env_value('DOCUMENT_ENCRYPTION_KEY', '');
    if ($configured !== '') {
        if (!preg_match('/^[a-fA-F0-9]{64}$/D', $configured)) throw new RuntimeException('Invalid document encryption key.');
        return hex2bin($configured);
    }
    $file = sm_private() . '/document-encryption.key';
    $lock = fopen($file . '.lock', 'c+');
    if (!$lock) throw new RuntimeException('Document key lock unavailable.');
    try {
        if (!flock($lock, LOCK_EX)) throw new RuntimeException('Document key lock unavailable.');
        if (!is_file($file) && $create) {
            $fp = fopen($file, 'x');
            if (!$fp) throw new RuntimeException('Document key unavailable.');
            try { chmod($file, 0600); if (fwrite($fp, bin2hex(random_bytes(32))) !== 64) throw new RuntimeException('Document key write failed.'); } finally { fclose($fp); }
        }
        $hex = is_file($file) ? trim((string) file_get_contents($file)) : '';
        if (!preg_match('/^[a-fA-F0-9]{64}$/D', $hex)) throw new RuntimeException('Document key unavailable.');
        return hex2bin($hex);
    } finally { flock($lock, LOCK_UN); fclose($lock); }
}
function sm_document_aad(string $path): string { return basename(dirname($path)) . '/' . basename($path); }
function sm_document_encrypt_bytes(string $data, string $path, string $key): string {
    if ($data === '' || strlen($data) > SM_DOC_LIMIT) throw new RuntimeException('Invalid document size.');
    $iv = random_bytes(12); $tag = '';
    $cipher = openssl_encrypt($data, 'aes-256-gcm', $key, OPENSSL_RAW_DATA, $iv, $tag, sm_document_aad($path), 16);
    if ($cipher === false || strlen($tag) !== 16) throw new RuntimeException('Document encryption failed.');
    return SM_DOC_MAGIC . $iv . $tag . $cipher;
}
function sm_document_decrypt_bytes(string $blob, string $path, string $key): string {
    $payload = substr($blob, strlen(SM_DOC_MAGIC));
    if (!str_starts_with($blob, SM_DOC_MAGIC) || strlen($payload) <= 28) throw new RuntimeException('Invalid encrypted document.');
    $plain = openssl_decrypt(substr($payload, 28), 'aes-256-gcm', $key, OPENSSL_RAW_DATA, substr($payload, 0, 12), substr($payload, 12, 16), sm_document_aad($path));
    if ($plain === false || $plain === '' || strlen($plain) > SM_DOC_LIMIT) throw new RuntimeException('Document authentication failed.');
    return $plain;
}
function sm_document_read(string $path): string {
    $size = filesize($path);
    if ($size === false || $size < 1 || $size > SM_DOC_LIMIT + 128) throw new RuntimeException('Invalid document size.');
    $blob = file_get_contents($path);
    if ($blob === false) throw new RuntimeException('Document read failed.');
    if (str_starts_with($blob, SM_DOC_MAGIC)) return sm_document_decrypt_bytes($blob, $path, sm_document_key(false));
    // Existing documents remain readable until migrated; never automatically rewrite on viewing.
    if (strlen($blob) > SM_DOC_LIMIT) throw new RuntimeException('Invalid legacy document size.');
    return $blob;
}
function sm_document_store(string $tmp, string $dest, string $mime): bool {
    // Validate/re-encode using the existing upload helper in protected storage first.
    $stage = $dest . '.' . bin2hex(random_bytes(12)) . '.tmp';
    try {
        if (!sm_store_upload($tmp, $stage, $mime)) return false;
        chmod($stage, 0600);
        $data = file_get_contents($stage);
        if ($data === false) return false;
        $blob = sm_document_encrypt_bytes($data, $dest, sm_document_key(true));
        if (file_put_contents($dest, $blob, LOCK_EX) !== strlen($blob)) { @unlink($dest); return false; }
        chmod($dest, 0600);
        return true;
    } catch (Throwable $e) { @unlink($dest); error_log('Private document encryption failed.'); return false; }
    finally { if (is_file($stage)) @unlink($stage); }
}
