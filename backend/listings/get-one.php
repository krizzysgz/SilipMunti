<?php

require_once __DIR__ . '/../config/public-url.php';

if (empty($smInternalRead)) { header('Content-Type: application/json; charset=utf-8'); }
if (empty($smInternalRead)) { header('Cache-Control: no-store'); }

require_once __DIR__ . '/../config/database.php';

foreach ($_GET as $param) {
    if (!is_string($param)) {
        if (empty($smInternalRead)) http_response_code(422);
        echo json_encode(['success' => false, 'message' => 'Invalid query parameter.']);
        if (!empty($smInternalRead)) return;
        exit;
    }
}
if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    if (empty($smInternalRead)) { http_response_code(405); }
    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed.'
    ]);
    if (!empty($smInternalRead)) return;
    exit;
}

$listingId = $_GET['id'] ?? '';

if (!ctype_digit((string) $listingId) || (int) $listingId < 1) {
    if (empty($smInternalRead)) { http_response_code(422); }

    echo json_encode([
        'success' => false,
        'message' => 'Valid listing ID is required.'
    ]);
    if (!empty($smInternalRead)) return;
    exit;
}

$stmt = $pdo->prepare("
    SELECT
        l.id,
        l.landlord_id,
        l.rental_type_id,
        rt.name AS rental_type,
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
        l.verification_status,
        l.nearby_establishments,
        l.transport_routes,
        l.amenities,
        l.created_at,
        l.updated_at,
            (
                SELECT COUNT(*) FROM property_supporting_documents psd
                WHERE psd.listing_id = l.id AND psd.verification_status = 'approved'
            ) AS approved_property_proof_count,
        CONCAT(u.first_name, ' ', u.last_name) AS landlord_name,
        (
            SELECT COUNT(DISTINCT vd.document_type)
            FROM verification_documents vd
            WHERE vd.landlord_id = u.id
              AND vd.verification_status = 'approved'
              AND vd.deleted_at IS NULL
              AND vd.document_type = 'valid_id'
        ) AS landlord_approved_document_count
    FROM listings l
    INNER JOIN users u
        ON u.id = l.landlord_id
    INNER JOIN rental_types rt
        ON rt.id = l.rental_type_id
    WHERE l.id = :listing_id
        AND l.deleted_at IS NULL
        AND u.deleted_at IS NULL
        AND u.landlord_status = 'approved'
        AND rt.deleted_at IS NULL
        AND l.verification_status = 'verified'
        AND l.availability_status = 'available'
    LIMIT 1
");

$stmt->execute([
    'listing_id' => (int) $listingId
]);

$listing = $stmt->fetch();

if (!$listing) {
    if (empty($smInternalRead)) { http_response_code(404); }

    echo json_encode([
        'success' => false,
        'message' => 'Listing not found.'
    ]);
    if (!empty($smInternalRead)) return;
    exit;
}

$imageStmt = $pdo->prepare("
    SELECT
        id,
        image_path,
        uploaded_at
    FROM listing_images
    WHERE listing_id = :listing_id
        AND deleted_at IS NULL
    ORDER BY id ASC
");

$imageStmt->execute([
    'listing_id' => $listing['id']
]);

$images = $imageStmt->fetchAll();

foreach ($images as &$image) {
    $image['id'] = (int) $image['id'];
    $image['image_url'] = sm_listing_image_url($image['id']);
        unset($image['image_path']);
}

unset($image);

$listing['images'] = $images;
$listing['primary_image'] = $images[0]['image_url'] ?? null;
$listing['property_verified'] = (int)($listing['approved_property_proof_count'] ?? 0) > 0;
unset($listing['approved_property_proof_count']);
$listing['landlord_approved_document_count'] =
    (int) $listing['landlord_approved_document_count'];
$listing['landlord_verification_level'] =
    $listing['landlord_approved_document_count'] === 1
        ? 'fully_verified'
        : 'unverified';

echo json_encode([
    'success' => true,
    'message' => 'Listing retrieved successfully.',
    'data' => [
        'listing' => $listing
    ]
]);
