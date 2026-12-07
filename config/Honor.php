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

    // Semester paling awal yang boleh disinkronkan (2021 Ganjil)
    'semester_awal' => env('HONOR_SEMESTER_AWAL', '20211'),
];