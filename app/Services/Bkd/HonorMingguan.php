<?php

namespace App\Services\Bkd;

/**
 * Honor pengajaran per MINGGU dari distribusi SKS + jadwal pertemuan Academia. Murni array, tanpa database.
 *
 * Aturan:
 *  - Status tiap kelas (wajib / 100% / 50% / tidak dibayar) mengikuti distribusi SKS Academia (wm, kelebihan_sks_100,
 *    kelebihan_sks_50, kelebihan_tidak_dibayar); nilainya sudah porsi dosen itu.
 *  - Sebuah kelas dihitung pada minggu tertentu bila dosen punya minimal satu sesi (tidak dibatalkan) di minggu itu
 *    (= satu tatap muka). Jumlah minggu kelas berjalan otomatis menggantikan pengali "tatap muka realisasi".
 *  - Honor kelas per minggu = tarif x (SKS 100% + 0,5 x SKS 50%).
 *  - Minggu 1 = minggu (Senin-Minggu) yang memuat tanggal paling awal; minggu berikutnya berurutan.
 */
class HonorMingguan
{
    public static function senin(string $tanggal): \DateTimeImmutable
    {
        $d = new \DateTimeImmutable(substr($tanggal, 0, 10));

        return $d->modify('-' . ((int) $d->format('N') - 1) . ' days');
    }

    public static function nomorMinggu(string $tanggal, string $mulai): int
    {
        $selisih = self::senin($mulai)->diff(self::senin($tanggal));

        return (int) floor($selisih->days / 7) + 1;
    }

    public static function kunci($prodi, $matkul, $kelas): string
    {
        return trim((string) $prodi) . '|' . trim((string) $matkul) . '|' . mb_strtolower(trim((string) $kelas));
    }

    /**
     * @param array  $kelas baris distribusi: kunci, mata_kuliah, kelas, jenis_kelas, prodi, sks, wm, s100, s50, tdk, tarif|null, catatan_tarif|null
     * @param array  $sesi  baris sesi: kunci, tanggal, jam_kuliah, ruang, sks, metode, status
     * @param string $mulai tanggal minggu 1 (Y-m-d)
     * @return array {minggu: [...], total: {...}}
     */
    public static function hitung(array $kelas, array $sesi, string $mulai, float $pphPersen): array
    {
        $peta = [];
        foreach ($kelas as $k) {
            $peta[$k['kunci']] = $k;
        }
        $perMinggu = [];
        foreach ($sesi as $s) {
            if (!isset($peta[$s['kunci']])) {
                continue;
            }
            $n = self::nomorMinggu($s['tanggal'], $mulai);
            if ($n < 1) {
                continue; // sebelum tanggal mulai: abaikan
            }
            $perMinggu[$n][$s['kunci']][] = $s;
        }
        ksort($perMinggu);

        $minggu = [];
        $totalBruto = 0.0;
        $adaBruto = false;
        foreach ($perMinggu as $n => $kelasMinggu) {
            $awal = self::senin($mulai)->modify('+' . (($n - 1) * 7) . ' days');
            $baris = [];
            $w = ['sks' => 0.0, 'wm' => 0.0, 's100' => 0.0, 's50' => 0.0, 'tdk' => 0.0, 'bruto' => 0.0];
            $tarifKosong = false;
            ksort($kelasMinggu);
            foreach ($kelasMinggu as $kunci => $daftarSesi) {
                $k = $peta[$kunci];
                $berbayar = $k['s100'] + 0.5 * $k['s50'];
                $honor = null;
                if ($berbayar <= 0) {
                    $honor = 0.0;
                } elseif ($k['tarif'] !== null) {
                    $honor = round($berbayar * $k['tarif'], 2);
                } else {
                    $tarifKosong = true;
                }
                usort($daftarSesi, fn ($a, $b) => strcmp($a['tanggal'] . $a['jam_kuliah'], $b['tanggal'] . $b['jam_kuliah']));
                $baris[] = [
                    'mataKuliah' => $k['mata_kuliah'], 'kelas' => $k['kelas'], 'jenisKelas' => $k['jenis_kelas'],
                    'prodi' => $k['prodi'], 'jurusan' => $k['jurusan'] ?? null, 'sks' => $k['sks'], 'sksWajib' => $k['wm'], 'sks100' => $k['s100'],
                    'sks50' => $k['s50'], 'sksTidakDibayar' => $k['tdk'],
                    'status' => self::status($k), 'tarif' => $k['tarif'], 'honor' => $honor,
                    'statusSister' => $k['status_sister'] ?? null, 'statusAcademia' => $k['status_academia'] ?? null,
                    'bandingCatatan' => $k['banding'] ?? null, 'beda' => (bool) ($k['beda'] ?? false),
                    'catatan' => $k['tarif'] === null && $berbayar > 0 ? $k['catatan_tarif'] : null,
                    'sesi' => array_map(fn ($s) => ['tanggal' => substr($s['tanggal'], 0, 10), 'jam' => $s['jam_kuliah'],
                        'ruang' => $s['ruang'], 'metode' => $s['metode'], 'sks' => $s['sks'],
                        'status' => $s['status'] ?? null], $daftarSesi),
                ];
                $w['sks'] += $k['sks'];
                $w['wm'] += $k['wm'];
                $w['s100'] += $k['s100'];
                $w['s50'] += $k['s50'];
                $w['tdk'] += $k['tdk'];
                $w['bruto'] += $honor ?? 0;
                if ($honor !== null && $berbayar > 0) {
                    $adaBruto = true;
                }
            }
            $pajak = PenghitungHonor::pajak($w['bruto'], $pphPersen);
            $totalBruto += $w['bruto'];
            $minggu[] = [
                'minggu' => $n, 'label' => "Minggu $n Perkuliahan",
                'tglAwal' => $awal->format('Y-m-d'), 'tglAkhir' => $awal->modify('+6 days')->format('Y-m-d'),
                'totalSks' => $w['sks'], 'sksWajib' => $w['wm'], 'sks100' => $w['s100'], 'sks50' => $w['s50'],
                'sksTidakDibayar' => $w['tdk'],
                'bruto' => $pajak['bruto'], 'pph' => $pajak['pph'], 'netto' => $pajak['netto'],
                'tarifKosong' => $tarifKosong, 'kelas' => $baris,
            ];
        }
        $pajak = PenghitungHonor::pajak($totalBruto, $pphPersen);

        return ['minggu' => $minggu, 'total' => [
            'jumlahMinggu' => count($minggu), 'bruto' => $pajak['bruto'], 'pph' => $pajak['pph'], 'netto' => $pajak['netto'],
            'honorDihitung' => $adaBruto, 'adaTarifKosong' => (bool) array_filter($minggu, fn ($m) => $m['tarifKosong']),
        ]];
    }

    private static function status(array $k): string
    {
        $p = [];
        if ($k['wm'] > 0) {
            $p[] = 'Wajib';
        }
        if ($k['s100'] > 0) {
            $p[] = '100%';
        }
        if ($k['s50'] > 0) {
            $p[] = '50%';
        }
        if ($k['tdk'] > 0) {
            $p[] = 'Tidak dibayar';
        }

        return $p ? implode(' + ', $p) : '-';
    }
}