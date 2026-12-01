<?php
declare(strict_types=1);

// Only called by the HTML gateway; config/ is denied by backend .htaccess.
function sm_page_public_data(PDO $pdo, string $endpoint, array $query): ?array
{
    $allowed = ['listings/get-all', 'rental-types/get-all', 'reviews/get-all', 'landlord/get-verified', 'home/get-rankings', 'listings/get-one', 'reviews/get-by-listing'];
    if (!in_array($endpoint, $allowed, true)) return null;
    $originalQuery = $_GET;
    $level = ob_get_level();
    $smInternalRead = true;
    $_GET = $query;
    ob_start();
    try {
        require __DIR__ . '/../' . $endpoint . '.php';
        $data = json_decode((string) ob_get_contents(), true, 512, JSON_THROW_ON_ERROR);
        return is_array($data) && ($data['success'] ?? false) === true ? $data : null;
    } catch (Throwable $e) {
        error_log('Page bootstrap public data failed: ' . $endpoint);
        return null; // Client falls back to the normal API.
    } finally {
        while (ob_get_level() > $level) ob_end_clean();
        $_GET = $originalQuery;
    }
}
