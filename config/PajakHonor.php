<?php

namespace App\Services\Bkd;

use Illuminate\Support\Facades\DB;

/**
 * Tarif PPh 21 atas honor menurut golongan penerima (bukan satu tarif untuk semua):
 * Gol IV = 15%, Gol III = 5%, Gol II dan I = 0%. Nilainya bisa diubah di config/honor.php (pph_golongan)
 * atau .env (HONOR_PPH_GOL_IV, HONOR_PPH_GOL_III, HONOR_PPH_GOL_II, HONOR_PPH_GOL_I).
 * Golongan tidak diketahui / bukan PNS: pakai tarif cadangan HONOR_PPH_PERSEN.
 */
class PajakHonor
{
    private const BAWAAN = ['IV' => 15.0, 'III' => 5.0, 'II' => 0.0, 'I' => 0.0];

    /** Persen PPh untuk golongan seperti "IV/a-Pembina" atau "III/c". */
    public static function persen(?string $golongan, ?float $cadangan = null): float
    {
        $cadangan = $cadangan ?? (float) config('sister.honor.pph_persen', 12);
        $kode = self::kodeGolongan($golongan);
        if ($kode === null) {
            return $cadangan;
        }
        $tabel = (array) config('sister.honor.pph_golongan', self::BAWAAN);

        return (float) ($tabel[$kode] ?? self::BAWAAN[$kode]);
    }

    /** "IV/a-Pembina" -> "IV"; "III/c" -> "III"; "II/b" -> "II"; tidak terbaca -> null */
    public static function kodeGolongan(?string $golongan): ?string
    {
        if ($golongan === null || !preg_match('/\b(IV|III|II|I)\b/i', $golongan, $m)) {
            return null;
        }

        return strtoupper($m[1]);
    }

    /** Golongan dosen pada semester itu: snapshot dosen_semester, lalu data pegawai (Academia). */
    public static function golonganDosen(string $idSdm, string $smt, ?string $nip = null): ?string
    {
        $g = DB::table('dosen_semester')->where('id_sdm', $idSdm)->where('id_smt', $smt)->value('golongan');
        if (!$g) {
            $g = DB::table('pegawai')->where('id_sdm', $idSdm)->value('golongan');
        }
        if (!$g && $nip) {
            $g = DB::table('pegawai')->where('nip', $nip)->value('golongan');
        }

        return $g ? (string) $g : null;
    }
}