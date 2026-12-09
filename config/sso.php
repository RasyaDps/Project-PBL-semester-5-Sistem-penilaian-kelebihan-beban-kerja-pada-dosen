<?php

/**
 * Login SSO PNJ (Apereo CAS yang memakai OpenID Connect, alur authorization code).
 * Nilai rahasia HANYA di .env, jangan ditulis di sini.
 *
 *   SSO_ENABLED=true
 *   SSO_CAS_BASE=https://dev-id.pnj.ac.id/cas
 *   SSO_CLIENT_ID=...
 *   SSO_CLIENT_SECRET=...
 *   SSO_REDIRECT_URI=http://localhost:3000/auth/callback     (harus persis sama dengan yang terdaftar di CAS)
 */
return [
    'enabled' => (bool) env('SSO_ENABLED', true),
    // true = logout aplikasi juga memanggil logout CAS (hanya untuk pengguna yang login lewat SSO)
    'logout_cas' => filter_var(env('SSO_LOGOUT_CAS', true), FILTER_VALIDATE_BOOLEAN),
    'cas_base' => rtrim((string) env('SSO_CAS_BASE', 'https://dev-id.pnj.ac.id/cas'), '/'),
    // kosong = ditemukan otomatis dari {cas_base}/oidc/.well-known/openid-configuration
    'discovery_url' => env('SSO_DISCOVERY_URL'),
    'authorize_url' => env('SSO_AUTHORIZE_URL'),
    'token_url' => env('SSO_TOKEN_URL'),
    'userinfo_url' => env('SSO_USERINFO_URL'),

    'client_id' => env('SSO_CLIENT_ID'),
    'client_secret' => env('SSO_CLIENT_SECRET'),
    'redirect_uri' => env('SSO_REDIRECT_URI', 'http://localhost:3000/auth/callback'),
    'scope' => env('SSO_SCOPE', 'openid profile email'),
    // cara mengirim client secret ke endpoint token: basic (header Authorization) atau post (isi form)
    'token_auth' => env('SSO_TOKEN_AUTH', 'basic'),

    // nama klaim yang dicoba (berurutan) untuk mencari pengguna di tabel akun (cocok ke akun.nip atau akun.username_sso)
    'klaim_identitas' => array_map('trim', explode(',', (string) env('SSO_CLAIM_IDENTITAS', 'nip,NIP,preferred_username,username,uid,sub'))),

    'verify_ssl' => (bool) env('SSO_VERIFY_SSL', true),
    'timeout' => (int) env('SSO_TIMEOUT', 20),
];