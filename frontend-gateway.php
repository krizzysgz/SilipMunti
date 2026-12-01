<?php
declare(strict_types=1);

define('SM_FRONTEND_GATEWAY', true);
require_once __DIR__ . '/backend/system/core.php';
require_once __DIR__ . '/backend/config/public-url.php';

try {
    $uri = rawurldecode((string) parse_url($_SERVER['REQUEST_URI'] ?? '', PHP_URL_PATH));
    $prefix = rawurldecode(sm_public_url('site/'));
    if (!str_starts_with($uri, $prefix) || str_contains($uri, "\0") || str_contains($uri, '\\')) {
        http_response_code(404);
        exit;
    }

    $page = substr($uri, strlen($prefix));
    // Redirect physical page directories to the public URL with a trailing slash.
    if ($page !== '' && !str_ends_with($page, '/')) {
        $directoryRoot = realpath(__DIR__ . '/frontend');
        $directory = realpath(__DIR__ . '/frontend/' . $page);
        if ($directoryRoot !== false && $directory !== false
            && str_starts_with($directory, $directoryRoot . DIRECTORY_SEPARATOR) && is_dir($directory)) {
            $encoded = implode('/', array_map('rawurlencode', explode('/', $page)));
            $query = (string) ($_SERVER['QUERY_STRING'] ?? '');
            header('Location: ' . sm_public_url('site/' . $encoded . '/') . ($query !== '' ? '?' . $query : ''), true, 302);
            exit;
        }
    }
    if ($page === '' || str_ends_with($page, '/')) {
        $page .= 'index.html';
    }

    // Keep the previous maintenance bookmark working.
    if ($page === 'maintenance.html') {
        header('Cache-Control: no-store');
        header('Location: ' . sm_public_url('frontend/index.html'), true, 303);
        exit;
    }

    $base = realpath(__DIR__ . '/frontend');
    $target = $base === false ? false : realpath($base . '/' . $page);
    if ($target === false || !str_starts_with($target, $base . DIRECTORY_SEPARATOR)
        || !is_file($target) || strtolower(pathinfo($target, PATHINFO_EXTENSION)) !== 'html') {
        $errorStatus = 404;
        require __DIR__ . '/backend/error.php';
        exit;
    }

    sm_request_lock(true);
    if (sm_state()['enabled'] && $page !== 'pages/auth/admin-login.html') {
        require_once __DIR__ . '/backend/config/session.php';
        if (empty($_SESSION['user_id']) || !isset($_SESSION['session_version'])) {
            sm_unavailable(true);
        }
        require_once __DIR__ . '/backend/config/database.php';
        if (!sm_is_admin($pdo)) {
            sm_unavailable(true);
        }
    }

    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    $html = file_get_contents($target);
    if ($html === false) throw new RuntimeException('Unable to read page.');
    $bootstrap = [];
    // Avoid opening a database connection merely to identify a visitor without a session cookie.
    if (str_contains($html, '/session.js') && isset($_COOKIE['silip_munti_session'])) {
        require_once __DIR__ . '/backend/config/session.php';
        if (!empty($_SESSION['user_id'])) {
            require_once __DIR__ . '/backend/middleware/auth.php';
            $bootstrap['session'] = current_user($pdo);
            if (is_array($bootstrap['session'])) {
                // These fields are not needed by shared navigation or role guards.
                unset($bootstrap['session']['email'], $bootstrap['session']['phone_number'], $bootstrap['session']['created_at']);
            }
        } else {
            $bootstrap['session'] = null;
        }
    } else {
        $bootstrap['session'] = null;
    }
    if (session_status() === PHP_SESSION_ACTIVE) session_write_close();
    if ($page === 'index.html') {
        require_once __DIR__ . '/backend/config/database.php';
        require_once __DIR__ . '/backend/config/page-bootstrap.php';
        $bootstrap['home'] = [];
        foreach ([
            'listings' => ['listings/get-all', []],
            'rentalTypes' => ['rental-types/get-all', []],
            'reviews' => ['reviews/get-all', []],
            'verifiedLandlords' => ['landlord/get-verified', ['limit' => '4']],
            'rankings' => ['home/get-rankings', []],
        ] as $key => [$endpoint, $query]) {
            $data = sm_page_public_data($pdo, $endpoint, $query);
            if ($data !== null) $bootstrap['home'][$key] = $data;
        }
    }
    if ($page === 'pages/properties/index.html' || $page === 'pages/properties/details.html') {
        require_once __DIR__ . '/backend/config/database.php';
        require_once __DIR__ . '/backend/config/page-bootstrap.php';
        $bootstrap['home'] = [];
        if ($page === 'pages/properties/index.html') {
            $types = sm_page_public_data($pdo, 'rental-types/get-all', []);
            if ($types !== null) $bootstrap['home']['rentalTypes'] = $types;
            $filters = array_intersect_key($_GET, array_flip(['search','barangay','rental_type_id','min_price','max_price','bedroom_no','landlord_id','sort','page']));
            if (!$filters) {
                $list = sm_page_public_data($pdo, 'listings/get-all', []);
                if ($list !== null) $bootstrap['home']['defaultListings'] = $list;
            }
        } elseif (isset($_GET['id']) && is_string($_GET['id']) && ctype_digit($_GET['id']) && (int)$_GET['id'] > 0) {
            $id = $_GET['id'];
            $listing = sm_page_public_data($pdo, 'listings/get-one', ['id' => $id]);
            if ($listing !== null) {
                $bootstrap['home']['propertyDetail'] = $listing;
                $reviews = sm_page_public_data($pdo, 'reviews/get-by-listing', ['listing_id' => $id]);
                if ($reviews !== null) $bootstrap['home']['propertyReviews'] = $reviews;
            }
        }
    }
    // Inert HTML attribute, not executable JS. Never shared-cache personalized pages.
    $encoded = htmlspecialchars(json_encode($bootstrap, JSON_INVALID_UTF8_SUBSTITUTE | JSON_THROW_ON_ERROR), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $tag = '<meta name="sm-page-bootstrap" content="' . $encoded . '">';
    $html = preg_replace_callback('/<head(?:\s[^>]*)?>/i', static fn(array $m): string => $m[0] . $tag, $html, 1) ?? $html;
    header('Cache-Control: private, no-store');
    echo $html;
} catch (Throwable $e) {
    error_log('Frontend gateway: ' . $e->getMessage());
    sm_unavailable(true, 'SilipMunti is temporarily unavailable. Please try again shortly.');
}
