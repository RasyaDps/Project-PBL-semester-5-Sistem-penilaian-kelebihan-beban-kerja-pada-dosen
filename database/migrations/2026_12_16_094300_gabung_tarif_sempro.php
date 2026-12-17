<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Seminar proposal skripsi/TA dan tesis satu tarif (SBM sama: 50.000 Gol IV / 44.750 Gol III).
 * SKRIPSI_SEMPRO dan TESIS_SEMPRO digabung menjadi satu kode: SEMPRO. Nilai tarif yang sudah diedit tetap dipakai.
 */
return new class extends Migration
{
    public function up(): void
    {
        $skripsi = DB::table('tarif_non_pengajaran')->where('kode', 'SKRIPSI_SEMPRO')->exists();
        $tesis = DB::table('tarif_non_pengajaran')->where('kode', 'TESIS_SEMPRO')->exists();

        if ($skripsi) {
            DB::table('tarif_non_pengajaran')->where('kode', 'TESIS_SEMPRO')->delete();
            $dari = 'SKRIPSI_SEMPRO';
        } elseif ($tesis) {
            $dari = 'TESIS_SEMPRO';
        } else {
            $dari = null; // belum ada: dibuat oleh TarifNonPengajaranSeeder
        }
        if ($dari) {
            DB::table('tarif_non_pengajaran')->where('kode', $dari)->update([
                'kode' => 'SEMPRO',
                'kelompok' => 'Seminar Proposal',
                'jenis_honor' => 'Penguji seminar proposal skripsi/TA/tesis',
                'catatan' => 'Satu tarif untuk skripsi/TA dan tesis.',
                'updated_at' => now(),
            ]);
        }
        DB::table('kegiatan_non_pengajaran')->whereIn('kode_tarif', ['SKRIPSI_SEMPRO', 'TESIS_SEMPRO'])->update(['kode_tarif' => 'SEMPRO']);
    }

    public function down(): void
    {
        $t = DB::table('tarif_non_pengajaran')->where('kode', 'SEMPRO')->first();
        if ($t) {
            $salin = (array) $t;
            unset($salin['id']);
            DB::table('tarif_non_pengajaran')->where('kode', 'SEMPRO')->update(['kode' => 'SKRIPSI_SEMPRO', 'kelompok' => 'Skripsi/TA', 'jenis_honor' => 'Penguji seminar proposal skripsi/TA']);
            DB::table('tarif_non_pengajaran')->insert(array_merge($salin, ['kode' => 'TESIS_SEMPRO', 'kelompok' => 'Tesis', 'jenis_honor' => 'Penguji seminar proposal tesis']));
        }
        DB::table('kegiatan_non_pengajaran')->where('kode_tarif', 'SEMPRO')->update(['kode_tarif' => 'SKRIPSI_SEMPRO']);
    }
};