<?php

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);
    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed.'
    ]);
    exit;
}

if (!isset($_COOKIE['silip_munti_session'])) {
    echo json_encode(['success' => true, 'message' => 'Guest session detected.', 'data' => ['authenticated' => false, 'user' => null]]);
    exit;
}
require_once __DIR__ . '/../middleware/auth.php';

try {
    $user = current_user($pdo);

    echo json_encode([
        'success' => true,
        'message' => $user
            ? 'Authenticated session detected.'
            : 'Guest session detected.',
        'data' => [
            'authenticated' => $user !== null,
            'user' => $user
        ]
    ]);
} catch (PDOException $exception) {
    error_log($exception->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Unable to check the current session.'
    ]);
}
