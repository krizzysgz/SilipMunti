<?php
// AI HTTP endpoints only. Never expose unexpected output or internal diagnostics.
// Temporary diagnostics: fixed fields only, no tokens, prompts or raw errors.
function sm_ai_diag_stage(string $stage): void
{
    $GLOBALS['sm_ai_diag_stage'] = $stage;
    if (!empty($GLOBALS['sm_ai_diag_enabled'])) {
        sm_ai_diag_write((int) (http_response_code() ?: 200), null, 'checkpoint');
    }
}

function sm_ai_diag_error(string $message, string $file, int $line, string $type): void
{
    $info = ['type' => $type, 'file' => basename($file), 'line' => $line];
    if (preg_match('/Call to undefined function ([A-Za-z_][A-Za-z0-9_\\\\]*)\(/', $message, $match)) {
        $info['reason'] = 'undefined_function';
        $info['function'] = $match[1];
    } elseif (preg_match('/SQLSTATE\[([A-Z0-9]{5})\]/', $message, $match)) {
        $info['sqlstate'] = $match[1];
    } elseif (str_contains($message, 'Failed opening required')) {
        $info['reason'] = 'missing_required_file';
    } elseif (str_contains($message, 'Cannot redeclare')) {
        $info['reason'] = 'duplicate_declaration';
    }
    $GLOBALS['sm_ai_diag_error'] = $info;
}

function sm_ai_diag_write(int $status, ?array $fatal = null, string $event = 'response'): void
{
    $provider = $GLOBALS['silip_munti_gemini_failure'] ?? null;
    if ($fatal !== null) {
        sm_ai_diag_error((string) $fatal['message'], (string) $fatal['file'], (int) $fatal['line'], 'fatal_' . $fatal['type']);
    }
    if (empty($GLOBALS['sm_ai_diag_enabled']) && $status < 500 && $provider === null && !isset($GLOBALS['sm_ai_diag_error'])) return;
    $data = [
        'time_utc' => gmdate('c'),
        'event' => $event,
        'endpoint' => basename((string) ($_SERVER['SCRIPT_FILENAME'] ?? 'unknown')),
        'http_status' => $status,
        'stage' => $GLOBALS['sm_ai_diag_stage'] ?? 'bootstrap',
        'provider_code' => $provider,
        'provider_http_reason' => $GLOBALS['silip_munti_gemini_error_details']['status'] ?? null,
        'curl_errno' => $GLOBALS['sm_ai_diag_curl_errno'] ?? null,
        'error' => $GLOBALS['sm_ai_diag_error'] ?? null,
        'php_version' => PHP_VERSION,
        'curl_available' => function_exists('curl_init'),
        'mbstring_available' => function_exists('mb_strlen') && function_exists('mb_substr') && function_exists('mb_strtolower'),
        'file_put_contents_available' => function_exists('file_put_contents'),
    ];
    // Existing backend and root .htaccess deny direct backend and .log access.
    // Overwrite rather than append to prevent unbounded log growth.
    $json = json_encode($data, JSON_PRETTY_PRINT | JSON_INVALID_UTF8_SUBSTITUTE);
    if (!is_string($json)) return;

    // A diagnostic failure must never break the API response.
    try {
        if (function_exists('file_put_contents')) {
            $written = @file_put_contents(__DIR__ . '/ai-diagnostic.log', $json . "\n", LOCK_EX);
            if ($written !== false) return;
        }
    } catch (Throwable $exception) {
        // Do not expose the exception or configuration in the response.
    }

    // Only sanitized fields are written to the private PHP error log.
    if (function_exists('error_log')) {
        try { @error_log('SilipMunti AI diagnostic: ' . $json); } catch (Throwable $exception) {}
    }
}

function sm_ai_json_start(bool $diagnostic = false): void
{
    $GLOBALS['sm_ai_diag_enabled'] = $diagnostic;
    ini_set('display_errors', '0');
    ini_set('display_startup_errors', '0');
    ini_set('log_errors', '1');
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    header('X-Content-Type-Options: nosniff');
    http_response_code(200);
    sm_ai_diag_stage('bootstrap');
    if ($diagnostic) {
        register_shutdown_function(static function (): void {
            $fatal = error_get_last();
            if ($fatal && in_array($fatal['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR], true)) {
                sm_ai_diag_write(500, $fatal, 'shutdown_fatal');
            }
        });
    }
    // Keep this buffer active until the response ends, including dependency exits.
    // Do not clear unrelated output buffers or bypass maintenance/rate-limit responses.
    ob_start(static function (string $body, int $phase): string {
        if (($phase & PHP_OUTPUT_HANDLER_CLEAN) !== 0) return '';
        $status = (int) (http_response_code() ?: 200);
        $fatal = error_get_last();
        $isFatal = $fatal && in_array($fatal['type'], [E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR, E_USER_ERROR], true);
        $data = json_decode($body, true);
        if (!$isFatal && is_array($data) && is_bool($data['success'] ?? null)) {
            if (!$data['success'] && ($status < 400 || $status > 599) && !headers_sent()) {
                http_response_code(500);
            }
            sm_ai_diag_write((int) http_response_code());
            return $body;
        }
        error_log('SilipMunti AI endpoint produced an invalid response.');
        if (!headers_sent()) {
            http_response_code($isFatal || $status < 400 || $status > 599 ? 500 : $status);
            header('Content-Type: application/json; charset=utf-8');
            header('Cache-Control: no-store');
        }
        sm_ai_diag_write((int) http_response_code(), $isFatal ? $fatal : null);
        return '{"success":false,"message":"The AI rental assistant is temporarily unavailable. Please try again."}';
    });
}

function sm_ai_json_send(array $payload): never
{
    $json = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    if ($json === false) {
        error_log('SilipMunti AI response encoding failed.');
        http_response_code(500);
        $json = '{"success":false,"message":"The AI rental assistant is temporarily unavailable."}';
    }
    echo $json;
    exit;
}

function sm_ai_read_request(): array
{
    // The fourth argument is the offset; the fifth is the maximum length.
    $raw = file_get_contents('php://input', false, null, 0, 65537);
    if ($raw === false) {
        http_response_code(400);
        sm_ai_json_send(['success' => false, 'message' => 'Unable to read request.']);
    }
    if (strlen($raw) > 65536) {
        http_response_code(413);
        sm_ai_json_send(['success' => false, 'message' => 'Request is too large.']);
    }
    $data = json_decode($raw, true);
    if (!is_array($data) || !str_starts_with(ltrim($raw), '{')) {
        http_response_code(400);
        sm_ai_json_send(['success' => false, 'message' => 'Invalid JSON data.']);
    }
    return $data;
}
