<?php
declare(strict_types=1);

/** Resolve the public mount from the executing script's URL and filesystem paths. */
function sm_public_base(): string
{
    static $base;
    if ($base !== null) {
        return $base;
    }

    $root = str_replace('\\', '/', (string) realpath(dirname(__DIR__, 2)));
    $file = str_replace('\\', '/', (string) realpath((string) ($_SERVER['SCRIPT_FILENAME'] ?? '')));
    $script = (string) ($_SERVER['SCRIPT_NAME'] ?? '');
    if (!str_starts_with($file, $root . '/') || !str_starts_with($script, '/')) {
        return $base = '';
    }

    $relativeFile = substr($file, strlen($root));
    $decodedScript = rawurldecode($script);
    if (str_starts_with($relativeFile, '/backend/')) {
        $alias = '/api/' . substr($relativeFile, 9);
        $cleanAlias = preg_replace('/\.php$/', '', $alias);
        if (str_ends_with($decodedScript, $alias)) $relativeFile = $alias;
        elseif (str_ends_with($decodedScript, $cleanAlias)) $relativeFile = $cleanAlias;
    }
    if (!str_ends_with($decodedScript, $relativeFile)) {
        return $base = '';
    }

    $mount = substr($decodedScript, 0, -strlen($relativeFile));
    return $base = implode('/', array_map('rawurlencode', explode('/', $mount)));
}

/** Build a same-origin URL from a path relative to the application root. */
function sm_public_url(string $path): string
{
     $path = ltrim($path, '/');
    if ($path === 'backend' || str_starts_with($path, 'backend/')) {
        $path = 'api' . substr($path, 7);
    } elseif ($path === 'frontend' || str_starts_with($path, 'frontend/')) {
        $path = 'site' . substr($path, 8);
    }
    return sm_public_base() . '/' . $path;
}

/** Public listing photos are addressed by database ID, not disk path. */
function sm_listing_image_url(mixed $id): ?string
{
    return filter_var($id, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) !== false
        ? sm_public_url('image.php?id=' . (int) $id) : null;
}
