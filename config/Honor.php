<?php

return [
    // PPh atas honor bruto (persen). Ubah lewat .env: HONOR_PPH_PERSEN=12
    'pph_persen' => (float) env('HONOR_PPH_PERSEN', 12), // tarif cadangan bila golongan tidak diketahui

    // PPh 21 menurut golongan penerima (persen): Gol IV 15%, Gol III 5%, Gol II/I 0%
    'pph_golongan' => [
        'IV' => (float) env('HONOR_PPH_GOL_IV', 15),
        'III' => (float) env('HONOR_PPH_GOL_III', 5),
        'II' => (float) env('HONOR_PPH_GOL_II', 0),
        'I' => (float) env('HONOR_PPH_GOL_I', 0),
    ],

    // Subtotal kelas dikalikan tatap muka realisasi (minggu) dosen. Perdir Lampiran V sendiri hanya
    // menyebut "SKS dibayarkan = SKS penugasan x tarif"; matikan dengan HONOR_KALIKAN_TATAP_MUKA=false
    // bila tarif ternyata sudah per SKS per semester.
    'kalikan_tatap_muka' => filter_var(env('HONOR_KALIKAN_TATAP_MUKA', true), FILTER_VALIDATE_BOOLEAN),

    // Bandingkan status kelas dengan BKD akhir SISTER (SISTER menang). Matikan: HONOR_BANDING_SISTER=false
    'banding_sister' => filter_var(env('HONOR_BANDING_SISTER', true), FILTER_VALIDATE_BOOLEAN),

    // Sumber status Selesai/Beban lebih untuk menghitung honor pengajaran:
    //   'academia' (bawaan) = angka distribusi SKS Academia; SISTER hanya ditampilkan sebagai pembanding.
    //   'sister'            = bila berbeda, status SISTER yang dipakai (kelebihan dinolkan bila SISTER "Selesai").
    'status_sumber' => env('HONOR_STATUS_SUMBER', 'academia'),

    // true = honor pengajaran DITAHAN bila simpulan asesor BKD bukan "M" atau laporan akhir tidak ada.
    // false (bawaan) = tetap dihitung dari Academia, hanya diberi peringatan.
    'tahan_bila_bkd_belum_m' => filter_var(env('HONOR_TAHAN_BILA_BKD_BELUM_M', false), FILTER_VALIDATE_BOOLEAN),

    // Semester paling awal yang boleh disinkronkan (2021 Ganjil)
    'semester_awal' => env('HONOR_SEMESTER_AWAL', '20211'),
];
