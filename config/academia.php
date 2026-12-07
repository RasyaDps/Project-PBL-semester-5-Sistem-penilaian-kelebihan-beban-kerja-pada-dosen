<?php

/**
 * Web service Academia (distribusi SKS dosen dan data akademik lain). Nilai diisi di .env:
 *
 *   ACADEMIA_BASE_URL=https://academia.example.ac.id      (alamat server, tanpa /academia/public)
 *   ACADEMIA_TOKEN=token-tetap-dari-academia
 *
 * Opsional:
 *   ACADEMIA_AUTH_HEADER=Authorization   (nama header token)
 *   ACADEMIA_AUTH_SCHEME=Bearer          (awalan nilai header; kosongkan bila token dikirim apa adanya)
 *   ACADEMIA_VERIFY_SSL=true
 *   ACADEMIA_TIMEOUT=30
 */
return [
    'base_url' => env('ACADEMIA_BASE_URL', ''),
    'token' => env('ACADEMIA_TOKEN', ''),
    'auth_header' => env('ACADEMIA_AUTH_HEADER', 'Authorization'),
    'auth_scheme' => env('ACADEMIA_AUTH_SCHEME', 'Bearer'),
    'verify_ssl' => filter_var(env('ACADEMIA_VERIFY_SSL', true), FILTER_VALIDATE_BOOLEAN),
    'timeout' => (int) env('ACADEMIA_TIMEOUT', 30),
    // jumlah percobaan per permintaan bila Academia membalas 500/502/503/504 atau tidak terjangkau
    'coba_ulang' => (int) env('ACADEMIA_COBA_ULANG', 3),
    // awalan path semua endpoint (sesuai file YAML Academia)
    'path_prefix' => env('ACADEMIA_PATH_PREFIX', '/academia/public'),

    // modul personalia (data pegawai/dosen): awalan path dan token. Token kosong = pakai ACADEMIA_TOKEN.
    'personalia_prefix' => env('ACADEMIA_PERSONALIA_PREFIX', '/personalia/public'),
    'personalia_token' => env('ACADEMIA_PERSONALIA_TOKEN', ''),
    // penarikan daftar pegawai: halaman 1..halaman_maks, limit per halaman
    'pegawai_halaman_maks' => (int) env('ACADEMIA_PEGAWAI_HALAMAN_MAKS', 14),
    'pegawai_limit' => (int) env('ACADEMIA_PEGAWAI_LIMIT', 100),
    // jenis_pegawai (Academia) yang dianggap DOSEN TETAP (masuk tabel dosen_tetap); dicocokkan tanpa huruf besar/kecil
    'jenis_dosen_tetap' => array_map('trim', explode(',', (string) env('ACADEMIA_JENIS_DOSEN_TETAP', 'PNS,CPNS,PPPK,Tetap,Dosen Tetap'))),

    // jadwal perkuliahan (rencana-jadwal): status sesi yang TIDAK dihitung (huruf kecil, dicocokkan sebagian)
    'sesi_status_abaikan' => array_map('trim', explode(',', (string) env('ACADEMIA_SESI_STATUS_ABAIKAN', 'batal,dibatalkan,ditolak'))),
    // daftar kelas kuliah per prodi dianggap segar selama sekian menit (hemat panggilan saat sinkron banyak dosen)
    'kelas_cache_menit' => (int) env('ACADEMIA_KELAS_CACHE_MENIT', 360),
];