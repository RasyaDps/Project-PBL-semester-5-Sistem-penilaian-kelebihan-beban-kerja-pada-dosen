<?php

namespace App\Support;

use Carbon\Carbon;

/**
 * Kode semester SISTER: 4 digit tahun mulai tahun ajaran + 1 (ganjil) / 2 (genap).
 * 20251 = 2025/2026 Ganjil (Agu 2025 - Jan 2026); 20252 = 2025/2026 Genap (Feb - Jul 2026).
 */
class SemesterHelper
{
    public static function valid(string $kode): bool
    {
        return (bool) preg_match('/^\d{4}[12]$/', $kode);
    }

    public static function label(string $kode): string
    {
        $tahun = (int) substr($kode, 0, 4);

        return $tahun . '/' . ($tahun + 1) . ' ' . (substr($kode, 4, 1) === '1' ? 'Ganjil' : 'Genap');
    }

    /** Semester yang sedang berjalan pada tanggal tertentu. */
    public static function terkini(?Carbon $tanggal = null): string
    {
        $t = $tanggal ?: Carbon::today();
        $bulan = (int) $t->month;
        $tahun = (int) $t->year;
        if ($bulan >= 8) {
            return $tahun . '1';
        }
        if ($bulan >= 2) {
            return ($tahun - 1) . '2';
        }

        return ($tahun - 1) . '1'; // Januari masih ganjil tahun ajaran sebelumnya
    }

    /** Dari $awal (mis. 20211) sampai semester terkini, terbaru lebih dulu. */
    public static function daftar(string $awal = '20211', ?Carbon $tanggal = null): array
    {
        $akhir = self::terkini($tanggal);
        $hasil = [];
        $tahun = (int) substr($awal, 0, 4);
        $jenis = (int) substr($awal, 4, 1);
        while (true) {
            $kode = $tahun . $jenis;
            if (strcmp($kode, $akhir) > 0) {
                break;
            }
            $hasil[] = ['kode' => $kode, 'label' => self::label($kode), 'terkini' => $kode === $akhir];
            if ($jenis === 1) {
                $jenis = 2;
            } else {
                $jenis = 1;
                $tahun++;
            }
        }

        return array_reverse($hasil);
    }
}