<?php
declare(strict_types=1);
require_once __DIR__ . '/../system/core.php';
function sm_catalog_cache_file(): string { return sm_private() . '/catalog-v1.json'; }
function sm_catalog_read(): ?array {
    try {
        $file = sm_catalog_cache_file();
        if (!is_file($file) || time() - filemtime($file) >= 30 || filesize($file) > 262144) return null;
        $data = sm_json_file($file);
        return isset($data['rental_types']) && is_array($data['rental_types']) ? $data['rental_types'] : null;
    } catch (Throwable $e) { return null; }
}
function sm_catalog_write(array $rows): void {
    try { sm_atomic(sm_catalog_cache_file(), ['rental_types' => $rows]); } catch (Throwable $e) { /* optional optimization */ }
}
function sm_catalog_invalidate(): void {
    try { $file = sm_catalog_cache_file(); if (is_file($file)) @unlink($file); } catch (Throwable $e) { /* expires within 30s */ }
}
