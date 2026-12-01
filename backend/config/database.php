<?php

require_once __DIR__ . '/env.php';

// Standardize PHP timezone to UTC.
date_default_timezone_set('UTC');

$host = env_value('DB_HOST', '');
$port = env_value('DB_PORT', '3306');
$dbname = env_value('DB_NAME', '');
$username = env_value('DB_USERNAME', '');
$password = env_value('DB_PASSWORD', '');

if (
    $host === null
    || $port === null
    || !ctype_digit($port)
    || (int) $port < 1
    || (int) $port > 65535
    || $dbname === null
    || $dbname === ''
    || $username === null
) {
    error_log('Database configuration is invalid.');
    http_response_code(500);
    exit('Database configuration error.');
}

try {
    $pdo = new PDO(
        "mysql:host=$host;port=$port;dbname=$dbname;charset=utf8mb4",
        $username,
        $password ?? '',
        [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
            PDO::ATTR_STRINGIFY_FETCHES => false
        ]
    );

    // Standardize MySQL session timezone to UTC.
    $pdo->exec("SET SESSION time_zone = '+00:00'");

} catch (PDOException $e) {
    error_log($e->getMessage());
    http_response_code(500);
    exit('Database connection failed.');
}


// SILIPMUNTI_SYSTEM_GATE_V1
require_once __DIR__ . '/../system/core.php';

try {
    sm_runtime_gate($pdo);
} catch (Throwable $exception) {
    error_log('System gate: ' . $exception->getMessage());
    sm_unavailable(
        defined('SM_FRONTEND_GATEWAY'),
        'SilipMunti is temporarily unavailable. Please try again shortly.'
    );
}