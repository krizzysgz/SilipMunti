
<?php

// Server-side AI configuration; no putenv() dependency.
function silipMuntiLoadEnvironment(): array
{
    static $variables = null;

    if ($variables !== null) {
        return $variables;
    }

    $variables = [];
    $environmentPath = dirname(__DIR__) . '/.env';

    if (
        !is_file($environmentPath)
        || !is_readable($environmentPath)
    ) {
        return $variables;
    }

    $lines = file(
        $environmentPath,
        FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES
    );

    if ($lines === false) {
        return $variables;
    }

    foreach ($lines as $line) {
        $line = trim(
            preg_replace('/^\xEF\xBB\xBF/', '', $line) ?? $line
        );

        if (
            $line === ''
            || str_starts_with($line, '#')
            || !str_contains($line, '=')
        ) {
            continue;
        }

        [$key, $value] = array_map(
            'trim',
            explode('=', $line, 2)
        );

        if (
            preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $key) !== 1
            || array_key_exists($key, $variables)
        ) {
            continue;
        }

        if (strlen($value) >= 2) {
            $first = $value[0];
            $last = substr($value, -1);

            if (
                ($first === '"' && $last === '"')
                || ($first === "'" && $last === "'")
            ) {
                $value = substr($value, 1, -1);
            }
        }

        $variables[$key] = $value;
    }

    return $variables;
}

function silipMuntiEnvironment(
    string $key,
    ?string $default = null
): ?string {
    $value = function_exists('getenv')
        ? getenv($key)
        : false;

    if ($value === false) {
        $variables = silipMuntiLoadEnvironment();

        $value = $_ENV[$key]
            ?? $variables[$key]
            ?? null;
    }

    return !is_string($value) || trim($value) === ''
        ? $default
        : trim($value);
}
