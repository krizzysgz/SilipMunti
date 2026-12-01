<?php

require_once __DIR__ . '/../config/public-url.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

require_once __DIR__ . '/../middleware/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);

    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed.'
    ]);
    exit;
}

$renter = require_role($pdo, ['renter']);
// Authentication and CSRF checks completed; this read does not mutate session state.
if (session_status() === PHP_SESSION_ACTIVE) session_write_close();

$stmt = $pdo->prepare("
    SELECT
        f.id AS favorite_id,
        f.saved_at,
        l.id AS listing_id,
        l.title,
        l.description,
        l.price,
        l.address,
        l.city,
        l.barangay,
        l.latitude,
        l.longitude,
        l.bedroom_no,
        l.listing_size,
        l.occupancy_limit,
        l.availability_status,
        l.rental_type_id,
        rt.name AS rental_type,
        CONCAT(u.first_name, ' ', u.last_name) AS landlord_name
    FROM favorites f
    INNER JOIN listings l
        ON l.id = f.listing_id
    INNER JOIN users u
        ON u.id = l.landlord_id
    INNER JOIN rental_types rt
        ON rt.id = l.rental_type_id
    WHERE f.renter_id = :renter_id
        AND l.deleted_at IS NULL
        AND u.deleted_at IS NULL
        AND u.landlord_status = 'approved'
        AND rt.deleted_at IS NULL
        AND l.verification_status = 'verified'
    ORDER BY f.saved_at DESC
");

$stmt->execute([
    'renter_id' => $renter['id']
]);

$favorites = $stmt->fetchAll();

$imagesByListing = [];
$listingIds = array_values(array_unique(array_map('intval', array_column($favorites, 'listing_id'))));
foreach (array_chunk($listingIds, 500) as $ids) {
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $imageStmt = $pdo->prepare("SELECT listing_id, id, uploaded_at FROM listing_images
        WHERE listing_id IN ($placeholders) AND deleted_at IS NULL ORDER BY listing_id, id ASC");
    $imageStmt->execute($ids);
    while ($image = $imageStmt->fetch()) {
        $listingId = (int) $image['listing_id'];
        unset($image['listing_id']);
        $image['id'] = (int) $image['id'];
        $image['image_url'] = sm_listing_image_url($image['id']);
        $imagesByListing[$listingId][] = $image;
    }
}

foreach ($favorites as &$favorite) {
    $favorite['favorite_id'] = (int) $favorite['favorite_id'];
    $favorite['listing_id'] = (int) $favorite['listing_id'];
    $favorite['rental_type_id'] = (int) $favorite['rental_type_id'];
    $favorite['price'] = (float) $favorite['price'];

    $images = $imagesByListing[$favorite['listing_id']] ?? [];

    $favorite['images'] = $images;
    $favorite['primary_image'] = $images[0]['image_url'] ?? null;
}

unset($favorite);

echo json_encode([
    'success' => true,
    'message' => 'Favorites retrieved successfully.',
    'data' => [
        'total' => count($favorites),
        'favorites' => $favorites
    ]
]);
