<?php

namespace App\Services\Bkd;

/**
 * Bentuk data untuk layar BKD / honor: murni array, tanpa akses database.
 */
class LaporanHonor
{
    /** Satu baris kelas_bkd (objek/array) -> baris untuk UI. */
    public static function kelas($r): array
    {
        $r = (array) $r;
        $s100 = $r['sks_dibayar_100'] ?? null;
        $s50 = $r['sks_dibayar_50'] ?? null;
        $tarif = $r['tarif_honor'] ?? null;
        $setara = ($s100 !== null || $s50 !== null) ? (float) $s100 + 0.5 * (float) $s50 : null;

        return [
            'id' => $r['id'] ?? null,
            'kodeMk' => $r['kode_mata_kuliah'] ?? null,
            'mataKuliah' => $r['mata_kuliah'] ?? null,
            'kelas' => $r['kelas'] ?? null,
            'jenisKelas' => $r['jenis_kelas'] ?? null,
            'sks' => isset($r['sks']) ? (float) $r['sks'] : null,
            'statusBkd' => $r['status_bkd'] ?? null,
            'status' => $r['status_hasil'] ?? null,
            'tipeKelas' => $r['status_team_teaching'] ?? null,
            'jumlahDosen' => isset($r['jumlah_dosen']) ? (int) $r['jumlah_dosen'] : null,
            'tatapMuka' => isset($r['tatap_muka_realisasi']) ? (int) $r['tatap_muka_realisasi'] : null,
            'tarif' => $tarif !== null ? (int) $tarif : null,
            'sks100' => $s100 !== null ? (float) $s100 : null,
            'sks50' => $s50 !== null ? (float) $s50 : null,
            'sksTidakDibayar' => isset($r['sks_tidak_dibayar']) ? (float) $r['sks_tidak_dibayar'] : null,
            // SKS dibayar (100% + 50% x 0,5) x tarif, sebelum dikalikan tatap muka
            'subtotal' => ($setara !== null && $tarif !== null) ? round($setara * $tarif) : null,
            // subtotal x tatap muka realisasi dosen (minggu)
            'total' => isset($r['honor_kelebihan']) ? (float) $r['honor_kelebihan'] : null,
            'catatan' => trim(($r['catatan'] ?? '') . ' ' . ($r['catatan_honor'] ?? '')) ?: null,
        ];
    }

    /**
     * @param array    $kelas baris hasil kelas()
     * @return array   sksSelesai, sksBebanLebih, perluCek, bruto, pph, netto, honorDihitung, honorTertunda
     */
    public static function ringkasan(array $kelas, float $pphPersen): array
    {
        $selesai = 0.0;
        $lebih = 0.0;
        $perluCek = 0;
        $bruto = 0.0;
        $dihitung = false;
        $tertunda = false;
        foreach ($kelas as $k) {
            if ($k['status'] === 'Selesai') {
                $selesai += (float) $k['sks'];
            } elseif ($k['status'] === 'Beban lebih') {
                $lebih += (float) $k['sks'];
                if ($k['total'] === null) {
                    $tertunda = true;
                }
            } elseif ($k['status'] === 'Perlu cek manual') {
                $perluCek++;
            }
            if ($k['total'] !== null) {
                $dihitung = true;
                $bruto += $k['total'];
            }
        }
        $pajak = PenghitungHonor::pajak($bruto, $pphPersen);

        return [
            'sksSelesai' => $selesai,
            'sksBebanLebih' => $lebih,
            'perluCek' => $perluCek,
            'bruto' => $pajak['bruto'],
            'pph' => $pajak['pph'],
            'netto' => $pajak['netto'],
            'honorDihitung' => $dihitung,
            'honorTertunda' => $tertunda,
        ];
    }

    /** belum | terverifikasi | ditolak -> label tampilan */
    public static function labelVerifikasi(?string $status): string
    {
        return ['terverifikasi' => 'Terverifikasi', 'ditolak' => 'Ditolak'][$status ?? ''] ?? 'Belum diverifikasi';
    }
}