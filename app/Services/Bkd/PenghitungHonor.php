<?php

namespace App\Services\Bkd;

/**
 * Menghitung honorarium kelebihan SKS per kelas (Perdir PNJ No. 11/2025 Pasal 11 dan Lampiran III, V).
 *
 * Aturan yang dipakai:
 *  - Kelas berstatus "Selesai" mengisi beban dari 0 sampai SKS wajib (W).
 *  - Kelas berstatus "Beban lebih" disusun dari tarif TERTINGGI (Pasal 11 ayat 4) lalu mengisi beban berikutnya.
 *  - SKS di atas W sampai maksimal (M)  : dibayar 100% x tarif.
 *  - SKS di atas M sampai M + 4         : dibayar  50% x tarif.
 *  - SKS di luar itu                    : tidak dibayar.
 *  - Satu kelas yang melewati batas dipecah (mis. 1 SKS di 100%, 2 SKS di 50%).
 *  - SKS dibayarkan = SKS dosen x tarif. Kolom "sks" dari SISTER sudah porsi dosen (kelas team teaching
 *    sudah terbagi), jadi tidak dibagi lagi.
 *  - Subtotal kelas (honor_kelebihan) = (SKS 100% x tarif + SKS 50% x tarif x 50%) x tatap muka realisasi
 *    dosen itu (minggu). Non team teaching = 16 minggu; team teaching = 16 dibagi jumlah dosen (mis. 8).
 *    Pengali ini TIDAK ada di Perdir Lampiran V (di sana: SKS dibayarkan = SKS penugasan x tarif); dipakai
 *    atas permintaan pengguna dan bisa dimatikan lewat parameter $kalikanTatapMuka / config honor.php.
 * Tidak dihitung (ditunda) bila ada kelas "Perlu cek manual", tarif/SKS/tatap muka kelas beban lebih kosong,
 * atau W/M tidak diketahui.
 */
class PenghitungHonor
{
    const KOLOM = ['sks_dibayar_100', 'sks_dibayar_50', 'sks_tidak_dibayar', 'honor_kelebihan', 'catatan_honor'];
    /** SKS wajib dan maksimal per kelompok dosen (Perdir Pasal 8 / Lampiran II) */
    const SKS_KELOMPOK = ['DS' => [10, 16], 'DT-1' => [4, 10], 'DT-2' => [5, 11], 'DT-3' => [6, 12]];
    const TAMBAHAN_50 = 4; // Pasal 11 ayat 3 huruf b: maksimal 4 SKS di atas batas maksimal

    /**
     * PPh atas honor bruto (dihitung di total per dosen, bukan per kelas, supaya pembulatan tidak bergeser).
     * @return array [bruto, pph, netto] dalam rupiah bulat
     */
    public static function pajak(float $bruto, float $persen): array
    {
        $bruto = round($bruto);
        $pph = round($bruto * $persen / 100);

        return ['bruto' => $bruto, 'pph' => $pph, 'netto' => $bruto - $pph];
    }

    private static function irisan(float $awal, float $akhir, float $bawah, float $atas): float
    {
        return max(0.0, min($akhir, $atas) - max($awal, $bawah));
    }

    /**
     * @param array    $baris baris kelas (hasil KelasBkdService) dengan status_hasil, sks, tarif_honor, kelas
     * @param int|null $wajib SKS wajib dosen pada semester itu
     * @param int|null $maks  SKS maksimal dosen pada semester itu
     * @param bool     $kalikanTatapMuka kalikan subtotal dengan tatap muka realisasi (minggu) dosen
     * @return array baris yang sama + kolom KOLOM
     */
    public static function hitung(array $baris, ?int $wajib, ?int $maks, bool $kalikanTatapMuka = true): array
    {
        foreach ($baris as $i => $b) {
            $baris[$i] += array_fill_keys(self::KOLOM, null);
        }
        $lebih = [];
        $sksSelesai = 0.0;
        $lengkap = true;
        $adaManual = false;
        foreach ($baris as $i => $b) {
            if ($b['status_hasil'] === 'Perlu cek manual') {
                $adaManual = true;
            } elseif ($b['status_hasil'] === 'Selesai') {
                $lengkap = $lengkap && is_numeric($b['sks']);
                $sksSelesai += (float) $b['sks'];
            } elseif ($b['status_hasil'] === 'Beban lebih') {
                $lebih[] = $i;
            }
        }
        if (!$lebih) {
            return $baris; // tidak ada beban lebih: tidak ada honor kelebihan
        }

        $tunda = null;
        if ($wajib === null || $maks === null) {
            $tunda = 'kelompok dosen / SKS wajib dan maksimal belum diketahui';
        } elseif ($adaManual) {
            $tunda = 'ada kelas berstatus Perlu cek manual, urutan tarif belum pasti';
        } elseif (!$lengkap) {
            $tunda = 'SKS kelas berstatus Selesai tidak lengkap';
        } else {
            foreach ($lebih as $i) {
                $nama = $baris[$i]['kelas'] ?: $baris[$i]['mata_kuliah'];
                if (!is_numeric($baris[$i]['sks']) || $baris[$i]['tarif_honor'] === null) {
                    $tunda = "SKS atau tarif kelas $nama belum ada";
                    break;
                }
                $tatap = $baris[$i]['tatap_muka_realisasi'] ?? null;
                if ($kalikanTatapMuka && (!is_numeric($tatap) || (float) $tatap <= 0)) {
                    $tunda = "tatap muka realisasi kelas $nama belum ada";
                    break;
                }
            }
        }
        if ($tunda !== null) {
            foreach ($lebih as $i) {
                $baris[$i]['catatan_honor'] = "ditunda: $tunda";
            }
            return $baris;
        }

        // Tarif tertinggi lebih dulu; kalau sama, urut nama kelas lalu urutan awal agar hasil selalu sama
        usort($lebih, function ($a, $b) use ($baris) {
            return ($baris[$b]['tarif_honor'] <=> $baris[$a]['tarif_honor'])
                ?: strcmp((string) $baris[$a]['kelas'], (string) $baris[$b]['kelas'])
                ?: ($a <=> $b);
        });

        $catatan = null;
        if ($sksSelesai < $wajib) {
            $catatan = "SKS kelas Selesai ($sksSelesai) kurang dari SKS wajib ($wajib): SKS beban lebih mengisi kekurangan itu lebih dulu (tidak dibayar)";
        }

        $posisi = $sksSelesai;
        foreach ($lebih as $i) {
            $sks = (float) $baris[$i]['sks'];
            $tarif = (float) $baris[$i]['tarif_honor'];
            $akhir = $posisi + $sks;
            $s100 = self::irisan($posisi, $akhir, $wajib, $maks);
            $s50 = self::irisan($posisi, $akhir, $maks, $maks + self::TAMBAHAN_50);
            $baris[$i]['sks_dibayar_100'] = round($s100, 2);
            $baris[$i]['sks_dibayar_50'] = round($s50, 2);
            $baris[$i]['sks_tidak_dibayar'] = round($sks - $s100 - $s50, 2);
            $faktor = $kalikanTatapMuka ? (float) $baris[$i]['tatap_muka_realisasi'] : 1.0;
            $baris[$i]['honor_kelebihan'] = round(($s100 * $tarif + $s50 * $tarif * 0.5) * $faktor, 2);
            $baris[$i]['catatan_honor'] = $catatan;
            $posisi = $akhir;
        }
        return $baris;
    }
}