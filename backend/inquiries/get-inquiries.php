<?php

require_once __DIR__ . '/../config/public-url.php';

header('Content-Type: application/json');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../middleware/auth.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    http_response_code(405);

    echo json_encode([
        'success' => false,
        'message' => 'Method not allowed.'
    ]);
    exit;
}

$user = require_role($pdo, ['renter', 'landlord']);
// Authentication and CSRF checks completed; this read does not mutate session state.
if (session_status() === PHP_SESSION_ACTIVE) session_write_close();

$sql = "
    SELECT
        i.id AS inquiry_id,
        i.inquiry_status,
        i.created_at,
        l.id AS listing_id,
        l.title AS listing_title,
        l.price,
        l.availability_status,
        renter.id AS renter_id,
        CONCAT(renter.first_name, ' ', renter.last_name) AS renter_name,
        renter.profile_picture AS renter_profile_picture,
        landlord.id AS landlord_id,
        CONCAT(landlord.first_name, ' ', landlord.last_name) AS landlord_name,
        landlord.profile_picture AS landlord_profile_picture,
        latest.message_text AS last_message,
        latest.created_at AS last_message_at,
        (
            SELECT COUNT(*)
            FROM messages m
            WHERE m.inquiry_id = i.id
                AND m.sender_id != :unread_user_id
                AND m.is_read = 0
                AND m.deleted_at IS NULL
        ) AS unread_count
    FROM inquiries i
    INNER JOIN listings l
        ON l.id = i.listing_id
    INNER JOIN users renter
        ON renter.id = i.renter_id
    INNER JOIN users landlord
        ON landlord.id = l.landlord_id
    LEFT JOIN messages latest ON latest.id = (
        SELECT m.id FROM messages m WHERE m.inquiry_id = i.id
            AND m.deleted_at IS NULL
        ORDER BY m.created_at DESC, m.id DESC LIMIT 1
    )
    WHERE i.deleted_at IS NULL
        AND l.deleted_at IS NULL
        AND renter.deleted_at IS NULL
        AND landlord.deleted_at IS NULL
";

$params = [
    'unread_user_id' => $user['id']
];

if ($user['role'] === 'renter') {
    $sql .= " AND i.renter_id = :account_id";
} else {
    $sql .= " AND l.landlord_id = :account_id";
}

$params['account_id'] = $user['id'];

$sql .= "
    ORDER BY
        COALESCE(last_message_at, i.created_at) DESC
";

$stmt = $pdo->prepare($sql);
$stmt->execute($params);

$inquiries = $stmt->fetchAll();

$primaryImages = [];
$listingIds = array_values(array_unique(array_map('intval', array_column($inquiries, 'listing_id'))));
foreach (array_chunk($listingIds, 500) as $ids) {
    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $imageStmt = $pdo->prepare("SELECT listing_id, MIN(id) AS id FROM listing_images
        WHERE listing_id IN ($placeholders) AND deleted_at IS NULL GROUP BY listing_id");
    $imageStmt->execute($ids);
    while ($image = $imageStmt->fetch()) {
        $primaryImages[(int) $image['listing_id']] = sm_listing_image_url($image['id']);
    }
}

$profilePictureUrl = static function ($path) {
    $path = trim((string) $path);
    if ($path === '') {
        return null;
    }
    if (preg_match('~^https?://~i', $path) || strpos($path, '/') === 0) {
        return $path;
    }
    return sm_public_url('backend/') . $path;
};

foreach ($inquiries as &$inquiry) {
    $inquiry['primary_image'] = $primaryImages[(int) $inquiry['listing_id']] ?? null;

    if ($user['role'] === 'renter') {
        $inquiry['other_user'] = [
            'id' => $inquiry['landlord_id'],
            'name' => $inquiry['landlord_name'],
            'role' => 'landlord',
            'profile_picture' => $inquiry['landlord_profile_picture'],
            'profile_picture_url' => $profilePictureUrl($inquiry['landlord_profile_picture'])
        ];
    } else {
        $inquiry['other_user'] = [
            'id' => $inquiry['renter_id'],
            'name' => $inquiry['renter_name'],
            'role' => 'renter',
            'profile_picture' => $inquiry['renter_profile_picture'],
            'profile_picture_url' => $profilePictureUrl($inquiry['renter_profile_picture'])
        ];
    }

    unset($inquiry['renter_profile_picture'], $inquiry['landlord_profile_picture']);
}
unset($inquiry);

echo json_encode([
    'success' => true,
    'message' => 'Inquiries retrieved successfully.',
    'data' => [
        'total' => count($inquiries),
        'inquiries' => $inquiries
    ]
]);