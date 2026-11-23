<?php

return [
    // PPh atas honor bruto (persen). Ubah lewat .env: HONOR_PPH_PERSEN=12
    'pph_persen' => (float) env('HONOR_PPH_PERSEN', 12),

    // Subtotal kelas dikalikan tatap muka realisasi (minggu) dosen. Perdir Lampiran V sendiri hanya
    // menyebut "SKS dibayarkan = SKS penugasan x tarif"; matikan dengan HONOR_KALIKAN_TATAP_MUKA=false
    // bila tarif ternyata sudah per SKS per semester.
    'kalikan_tatap_muka' => filter_var(env('HONOR_KALIKAN_TATAP_MUKA', true), FILTER_VALIDATE_BOOLEAN),

    // Semester paling awal yang boleh disinkronkan (2021 Ganjil)
    'semester_awal' => env('HONOR_SEMESTER_AWAL', '20211'),
];