<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

class TarifNonPengajaranSeeder extends Seeder
{
    /**
     * Tarif honor non-pengajaran, sumber: SBM No. 23/2026 hal. 11-13 (bruto, Gol IV / Gol III).
     * Hanya kegiatan yang dipakai sistem ini. Dibayar bila melampaui beban BKD.
     * Pembimbing skripsi: tarif penuh 350.000/310.000 per mahasiswa, dibagi 60% (pembimbing 1) dan 40% (pembimbing 2);
     * di tabel ini kolom honor adalah tarif penuh dan kolom persen adalah porsinya.
     *
     * Jalankan: php artisan db:seed --class=TarifNonPengajaranSeeder
     * PERHATIAN: menimpa honor baris yang sama. Jangan dijalankan ulang setelah tarif diedit lewat web.
     */
    public function run(): void
    {
        $now = now();
        $data = [
            // kode, kelompok, jenis honor, sumber data, satuan, persen, Gol IV, Gol III, catatan
            ['SKRIPSI_PEMBIMBING_1', 'Skripsi/TA', 'Pembimbing 1 skripsi/TA', '/bkd/ajar 110403', 'per mahasiswa', 60, 350000, 310000, 'Kerja sama mengikuti PKS.'],
            ['SKRIPSI_PEMBIMBING_2', 'Skripsi/TA', 'Pembimbing 2 skripsi/TA', '/bkd/ajar 110403', 'per mahasiswa', 40, 350000, 310000, 'Kerja sama mengikuti PKS.'],
            ['SKRIPSI_PENGUJI', 'Skripsi/TA', 'Penguji skripsi/TA', '/bkd/ajar 110502 (dugaan)', 'per mahasiswa', 100, 75000, 67100, 'Kode 110502 belum dipastikan.'],
            ['SKRIPSI_SEMPRO', 'Skripsi/TA', 'Penguji seminar proposal skripsi/TA', '/bkd/tunjang 141100 (teks seminar proposal)', 'per mahasiswa', 100, 50000, 44750, null],
            ['TESIS_PEMBIMBING_UTAMA', 'Tesis', 'Pembimbing utama tesis', '/bkd/ajar 110402', 'per mahasiswa', 100, 750000, 671100, 'Pembimbing minimal S3.'],
            ['TESIS_PEMBIMBING_PENDAMPING', 'Tesis', 'Pembimbing pendamping tesis', '/bkd/ajar 110402', 'per mahasiswa', 100, 500000, 447300, 'Pembimbing minimal S3.'],
            ['TESIS_PENGUJI', 'Tesis', 'Penguji seminar hasil/ujian tesis', '/bkd/ajar 110501', 'per mahasiswa', 100, 200000, 178950, 'Cek apakah 110501 = seminar hasil di SBM.'],
            ['TESIS_SEMPRO', 'Tesis', 'Penguji seminar proposal tesis', '/bkd/tunjang 141100 (teks seminar proposal)', 'per mahasiswa', 100, 50000, 44750, null],
            ['MAGANG', 'Magang/PKL', 'Pembimbing magang/PKL/OJT', '/bkd/ajar 110300', 'per mahasiswa', 100, 200000, 178900, null],
            ['PEMBIMBING_AKADEMIK', 'Pembimbing Akademik', 'Pembimbing akademik', '/bkd/ajar 110601', 'per mahasiswa per semester', 100, 20000, 17900, null],
        ];

        foreach ($data as [$kode, $kelompok, $jenis, $sumber, $satuan, $persen, $iv, $iii, $catatan]) {
            DB::table('tarif_non_pengajaran')->updateOrInsert(['kode' => $kode], [
                'kelompok' => $kelompok, 'jenis_honor' => $jenis, 'sumber_data' => $sumber, 'satuan' => $satuan,
                'persen' => $persen, 'honor_gol_iv' => $iv, 'honor_gol_iii' => $iii, 'catatan' => $catatan,
                'created_at' => $now, 'updated_at' => $now,
            ]);
        }
    }
}