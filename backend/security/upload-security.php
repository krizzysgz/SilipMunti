<?php
declare(strict_types=1);

/** Validate original filename, content type agreement and dimensions. No user-supplied path is used for storage. */
function sm_upload_error(array $file, string $mime, int $maxDimension): ?string
{
    $name = $file['name'] ?? null;
    $tmp = $file['tmp_name'] ?? null;
    $allowed = ['image/jpeg' => ['jpg','jpeg'], 'image/png' => ['png'], 'image/webp' => ['webp'], 'application/pdf' => ['pdf']];
    if (!is_string($name) || !is_string($tmp) || !isset($allowed[$mime]) || $name === '' || strlen($name) > 255
        || preg_match('~[\x00-\x1f\x7f/\\\\]~', $name) || str_starts_with($name, '.')
        || preg_match('/\.(?:php[0-9]*|phtml|phar|cgi|pl|py|sh|exe|bat|cmd|ps1|html?|svg|js)(?:\.|$)/i', $name)) {
        return 'Invalid or unsafe filename.';
    }
    if (!in_array(strtolower(pathinfo($name, PATHINFO_EXTENSION)), $allowed[$mime], true)) {
        return 'The file extension does not match the file contents.';
    }
    if ($mime === 'application/pdf') {
        $fp = @fopen($tmp, 'rb');
        $signature = $fp ? fread($fp, 5) : false;
        if ($fp) fclose($fp);
        return $signature === '%PDF-' ? null : 'Invalid PDF file.';
    }
    $info = @getimagesize($tmp);
    if (!$info || ($info['mime'] ?? null) !== $mime || $info[0] < 1 || $info[1] < 1
        || $info[0] > $maxDimension || $info[1] > $maxDimension) {
        return 'Invalid image format or dimensions.';
    }
    return null;
}

/** Store a validated upload. Use GD to strip trailing content/metadata when available. */
function sm_store_upload(string $tmp, string $destination, string $mime, bool $optimizeListing = false): bool
{
    if (!is_uploaded_file($tmp)) return false;
    if ($mime === 'application/pdf') return move_uploaded_file($tmp, $destination);
    $readers = ['image/jpeg' => 'imagecreatefromjpeg', 'image/png' => 'imagecreatefrompng', 'image/webp' => 'imagecreatefromwebp'];
    $writers = ['image/jpeg' => 'imagejpeg', 'image/png' => 'imagepng', 'image/webp' => 'imagewebp'];
    $reader = $readers[$mime] ?? ''; $writer = $writers[$mime] ?? '';
    if (!function_exists($reader) || !function_exists($writer)) {
        // Free hosting may omit GD or individual format support. Strict raster allowlist and nosniff still apply.
        return move_uploaded_file($tmp, $destination);
    }
    $info = @getimagesize($tmp);
    if (!$info) return false;
    // Bound the decoder allocation and preserve existing file dimensions where memory permits.
    $limit = trim((string) ini_get('memory_limit'));
    $bytes = function_exists('ini_parse_quantity') ? ini_parse_quantity($limit) : (int) $limit;
    if (!function_exists('ini_parse_quantity') && preg_match('/^([0-9]+)\s*([KMG])$/i', $limit, $m)) {
        $bytes = (int)$m[1] * (1024 ** (array_search(strtoupper($m[2]), ['K','M','G'], true) + 1));
    }
    $estimate = $info[0] * $info[1] * 8 + ($optimizeListing ? 32 : 16) * 1024 * 1024;
    if ($estimate > 256 * 1024 * 1024 || ($bytes > 0 && memory_get_usage(true) + $estimate > $bytes)) return false;
    $image = @$reader($tmp);
    if (!$image) return false;
    try {
        if ($optimizeListing && max($info[0], $info[1]) > 1920) {
            $ratio = 1920 / max($info[0], $info[1]);
            $w = max(1, (int)round($info[0] * $ratio)); $h = max(1, (int)round($info[1] * $ratio));
            $scaled = imagecreatetruecolor($w, $h);
            if (!$scaled) return false;
            if ($mime !== 'image/jpeg') { imagealphablending($scaled, false); imagesavealpha($scaled, true); imagefill($scaled, 0, 0, imagecolorallocatealpha($scaled, 0, 0, 0, 127)); }
            if (!imagecopyresampled($scaled, $image, 0, 0, 0, 0, $w, $h, $info[0], $info[1])) { imagedestroy($scaled); return false; }
            imagedestroy($image); $image = $scaled;
        }
        if ($mime === 'image/png' || $mime === 'image/webp') { imagealphablending($image, false); imagesavealpha($image, true); }
        $ok = match ($mime) {
            'image/jpeg' => @imagejpeg($image, $destination, $optimizeListing ? 82 : 90),
            'image/png' => @imagepng($image, $destination, 6),
            'image/webp' => @imagewebp($image, $destination, $optimizeListing ? 82 : 90),
            default => false
        };
        if (!$ok || !is_file($destination) || filesize($destination) < 1) { @unlink($destination); return false; }
        return true;
    } finally { imagedestroy($image); }
}
