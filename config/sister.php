<?php

return [
    'base_url' => env('SISTER_BASE_URL', 'https://sister-api.kemdiktisaintek.go.id/ws-sandbox.php/1.0'),

    // Field yang diminta endpoint /authorize
    'username'    => env('SISTER_USERNAME'),
    'password'    => env('SISTER_PASSWORD'),
    'id_pengguna' => env('SISTER_ID_PENGGUNA'),

    // Path endpoint data kegiatan/BKD, mis. /bkd/ajar (id_sdm & id_smt dikirim sebagai query).
    // Jika memakai placeholder {id_sdm} di path, id masuk ke path.
    'activity_path' => env('SISTER_ACTIVITY_PATH'),

    // Path endpoint "List data pengajaran pada suatu semester" (kode MK, kelas, dll).
    // Salin dari anchor URL di halaman dokumentasi (bagian setelah #get-).
    'teaching_path' => env('SISTER_PENGAJARAN_PATH'),

    // Isi false di .env hanya untuk sandbox/development
    'verify_ssl' => env('SISTER_VERIFY_SSL', true),

    'timeout' => 30,

    //'pengajaran_detail_path' => env('SISTER_PENGAJARAN_DETAIL_PATH', '/pengajaran/{id}'),

    // ------------------------------------------------------------------
    // Penarikan data pegawai/dosen dan pengelompokan DS / DT-1 / DT-2 / DT-3
    // Jika path memuat {id_sdm}, id masuk ke path; kalau tidak, dikirim sebagai query ?id_sdm=
    // ------------------------------------------------------------------
    'sdm_path'            => env('SISTER_SDM_PATH', '/referensi/sdm'),
    'jabfung_path'        => env('SISTER_JABFUNG_PATH', '/jabatan_fungsional'),
    'kepangkatan_path'    => env('SISTER_KEPANGKATAN_PATH', '/kepangkatan'),
    'tugas_tambahan_path' => env('SISTER_TUGAS_TAMBAHAN_PATH', '/tugas_tambahan'),

    // Nama parameter pencarian di endpoint /referensi/sdm (cocokkan dengan dokumentasi SISTER)
    'sdm_query' => [
        'nama' => env('SISTER_SDM_QUERY_NAMA', 'nama'),
        'nip'  => env('SISTER_SDM_QUERY_NIP', 'nip'),
    ],

    // Semester acuan. TANGGAL DI BAWAH ADALAH PLACEHOLDER: ganti sesuai kalender akademik PNJ.
        'semester' => [
        'id_smt'  => env('SISTER_SMT_ID', '20252'),   // kode semester SISTER, mis. 20261
        'nama'    => env('SISTER_SMT_NAMA', 'Ganjil 2025/2026'),
        'mulai'   => env('SISTER_SMT_MULAI', '2026-02-20'),
        'selesai' => env('SISTER_SMT_SELESAI', '2026-07-31'),
    ],

    'laporan_bkd_path'       => env('SISTER_LAPORAN_BKD_PATH', '/bkd/laporan_akhir_bkd'),
    'jabfung_ref_path'       => env('SISTER_JABFUNG_REF_PATH', '/referensi/jabatan_fungsional'),
    'pengajaran_detail_path' => env('SISTER_PENGAJARAN_DETAIL_PATH', '/pengajaran/{id}'),
];