<?php

if (empty($smInternalRead)) { header('Content-Type: application/json; charset=utf-8'); }

require_once __DIR__ . '/../config/database.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    if (empty($smInternalRead)) { http_response_code(405); }

    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed.'
    ]);

    if (!empty($smInternalRead)) return;

    exit;
}

require_once __DIR__ . '/../config/catalog-cache.php';
try {
    $rentalTypes = sm_catalog_read();
    if ($rentalTypes === null) {
    $getRentalTypes = $pdo->query(
        'SELECT
            id,
            name,
            description,
            created_at,
            updated_at
         FROM rental_types
         WHERE deleted_at IS NULL
         ORDER BY name ASC'
    );

    $rentalTypes = $getRentalTypes->fetchAll();
    sm_catalog_write($rentalTypes);
    }

    echo json_encode([
        'success' => true,
        'message' => 'Rental types retrieved successfully.',
        'data' => [
            'total' => count($rentalTypes),
            'rental_types' => $rentalTypes
        ]
    ]);
} catch (PDOException $exception) {
    error_log($exception->getMessage());

    if (empty($smInternalRead)) { http_response_code(500); }

    echo json_encode([
        'success' => false,
        'message' => 'Unable to retrieve rental types.'
    ]);
}