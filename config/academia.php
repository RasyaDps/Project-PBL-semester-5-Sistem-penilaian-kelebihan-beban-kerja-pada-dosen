<?php


return [
    'base_url' => env('ACADEMIA_BASE_URL', ''),
    'token' => env('ACADEMIA_TOKEN', ''),
    'auth_header' => env('ACADEMIA_AUTH_HEADER', 'Authorization'),
    'auth_scheme' => env('ACADEMIA_AUTH_SCHEME', 'Bearer'),
    'verify_ssl' => filter_var(env('ACADEMIA_VERIFY_SSL', true), FILTER_VALIDATE_BOOLEAN),
    'timeout' => (int) env('ACADEMIA_TIMEOUT', 30),
    // awalan path semua endpoint (sesuai file YAML Academia)
    'path_prefix' => env('ACADEMIA_PATH_PREFIX', '/academia/public'),
];