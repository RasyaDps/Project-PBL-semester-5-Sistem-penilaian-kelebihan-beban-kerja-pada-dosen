<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * "Lektor ---" -> "Lektor" di tarif_honor.jabatan_golongan (tarif tanpa golongan = berlaku untuk jabfung itu saja).
 * Baris yang bentrok dengan baris lain (jenis_kelas dan jabatan yang sama setelah dibersihkan) dibiarkan
 * dan dicatat di log, supaya tidak ada tarif yang hilang diam-diam.
 */
return new class extends Migration
{
    public function up(): void
    {
        $bersih = function (string $t): string {
            $t = trim(preg_replace('/[\s\x{00A0}]+/u', ' ', $t));

            return trim(preg_replace('/\s*(?:-{3,}|\x{2014}|\x{2013})\s*$/u', '', $t));
        };

        $bentrok = [];
        foreach (DB::table('tarif_honor')->get(['id', 'jenis_kelas', 'jabatan_golongan']) as $r) {
            $baru = $bersih($r->jabatan_golongan);
            if ($baru === $r->jabatan_golongan) {
                continue;
            }
            $ada = DB::table('tarif_honor')
                ->where('jenis_kelas', $r->jenis_kelas)
                ->where('jabatan_golongan', $baru)
                ->where('id', '!=', $r->id)
                ->exists();
            if ($ada) {
                $bentrok[] = "id {$r->id}: {$r->jenis_kelas} / {$r->jabatan_golongan}";
                continue;
            }
            DB::table('tarif_honor')->where('id', $r->id)->update(['jabatan_golongan' => $baru, 'updated_at' => now()]);
        }

        if ($bentrok) {
            Log::warning('tarif_honor: baris tidak diubah karena bentrok dengan baris lain: ' . implode(' | ', $bentrok));
        }
    }

    public function down(): void
    {
        // Tidak dapat dikembalikan: tidak diketahui baris mana yang dulu memakai "---".
    }
};