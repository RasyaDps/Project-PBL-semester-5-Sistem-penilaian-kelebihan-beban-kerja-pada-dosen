<?php

namespace App\Services\Bkd;

use Illuminate\Support\Facades\DB;

/**
 * Membandingkan status kelas Academia dengan BKD akhir SISTER.
 * Sumber status untuk honor diatur config honor.status_sumber: 'academia' (bawaan, SISTER hanya pembanding) atau 'sister'.
 * Bila 'sister':
 *  - SISTER "Selesai" tetapi Academia mencatat kelebihan SKS  -> kelebihan dinolkan (tidak dibayar), ditandai.
 *  - SISTER "Beban lebih" tetapi Academia tidak ada kelebihan -> angka tidak diubah, ditandai untuk diperiksa
 *    (pita 100%/50% hanya ada di distribusi SKS Academia).
 *  - Mata kuliah tidak ada di BKD SISTER / simpulan asesor bukan M / laporan tidak ada -> ditandai;
 *    honor ditahan hanya bila config honor.tahan_bila_bkd_belum_m = true.
 */
class BandingSister
{
    public static function muat(string $idSdm, string $smt): array
    {
        try {
            $lap = DB::table('bkd_laporan_sister')->where('id_sdm', $idSdm)->where('id_smt', $smt)->first();
            $ajar = $lap ? DB::table('bkd_ajar_sister')->where('id_sdm', $idSdm)->where('id_smt', $smt)->get()->keyBy('kunci')->all() : [];
        } catch (\Throwable $e) {
            return [null, []]; // tabel belum ada (migrasi belum dijalankan)
        }

        return [$lap, $ajar];
    }

    private static function statusAcademia(array $k): string
    {
        return ($k['s100'] + $k['s50'] + $k['tdk']) > 0 ? 'Beban lebih' : 'Selesai';
    }

    /**
     * @param array       $kelas  baris kelas (kunci, mata_kuliah, kelas, jenis_kelas, s100, s50, tdk, tarif, catatan_tarif, ...)
     * @param object|null $lap    baris bkd_laporan_sister (null = belum pernah ditarik)
     * @param array       $ajar   bkd_ajar_sister dikunci per 'kunci'
     * @param array|null  $indeks indeks tarif (untuk mata kuliah campuran), null bila tidak ada
     * @return array [$kelasBaru, $ringkasan]
     */
    public static function terapkan(array $kelas, $lap, array $ajar, ?array $indeks, callable $jabGol, bool $tahan = false, bool $ikutSister = false): array
    {
        $ring = ['status' => 'belum_ditarik', 'simpulan' => null, 'jumlahBeda' => 0, 'pesan' => [], 'daftarBeda' => []];
        foreach ($kelas as $i => $k) {
            $kelas[$i] += ['status_academia' => self::statusAcademia($k), 'status_sister' => null, 'banding' => null, 'beda' => false];
        }
        if (!$lap) {
            return [$kelas, $ring];
        }
        $ring['simpulan'] = $lap->simpulan_asesor;
        $tahanSemua = function (string $alasan) use (&$kelas, &$ring, $tahan) {
            foreach ($kelas as $i => $k) {
                $kelas[$i]['banding'] = $alasan;
                if ($tahan) {
                    $kelas[$i]['tarif'] = null;
                    $kelas[$i]['catatan_tarif'] = 'Ditahan: ' . $alasan;
                }
            }
            $ring['pesan'][] = $alasan . ($tahan ? ' Honor ditahan.' : ' Honor tetap dihitung dari Academia; periksa sebelum menyetujui.');
        };
        if (!$lap->ada_laporan) {
            $ring['status'] = 'tidak_ada_laporan';
            $tahanSemua('Laporan akhir BKD semester ini tidak ditemukan di SISTER.');

            return [$kelas, $ring];
        }
        if (strtoupper((string) $lap->simpulan_asesor) !== 'M') {
            $ring['status'] = 'tidak_memenuhi';
            $tahanSemua('Simpulan asesor BKD SISTER bukan "M" (' . ($lap->simpulan_asesor ?: 'kosong') . ').');

            return [$kelas, $ring];
        }
        $ring['status'] = 'memenuhi';

        $grup = [];
        foreach ($kelas as $i => $k) {
            $grup[BkdSisterService::kunciMk($k['mata_kuliah'])][] = $i;
        }
        foreach ($grup as $kunci => $indeksKelas) {
            $a = $ajar[$kunci] ?? null;
            if (!$a) {
                foreach ($indeksKelas as $i) {
                    $kelas[$i]['status_sister'] = 'Tidak ada di BKD';
                    $kelas[$i]['banding'] = 'Mata kuliah tidak ditemukan di BKD SISTER.';
                    $kelas[$i]['beda'] = true;
                }
                continue;
            }
            $selesai = (int) $a->selesai;
            $lebih = (int) $a->beban_lebih;
            $status = [];
            if ($lebih === 0) {
                foreach ($indeksKelas as $i) {
                    $status[$i] = 'Selesai';
                }
            } elseif ($selesai === 0) {
                foreach ($indeksKelas as $i) {
                    $status[$i] = 'Beban lebih';
                }
            } else {
                $kls = [];
                foreach ($indeksKelas as $i) {
                    $kls[$i] = ['kelas' => $kelas[$i]['kelas'], 'jenis_kelas' => $kelas[$i]['jenis_kelas']];
                }
                $h = PenentuStatusKelas::tentukan($kls, $selesai, $lebih, $jabGol, $indeks);
                foreach ($indeksKelas as $i) {
                    $s = $h[$i]['status_hasil'] ?? '';
                    $status[$i] = in_array($s, ['Selesai', 'Beban lebih'], true) ? $s : 'Campuran';
                }
            }
            foreach ($indeksKelas as $i) {
                $k = $kelas[$i];
                $s = $status[$i];
                $kelas[$i]['status_sister'] = $s;
                if ($s === 'Campuran') {
                    $kelas[$i]['banding'] = 'BKD SISTER campuran (Selesai dan Beban lebih), kelas mana yang lebih tidak dapat dipastikan. Periksa manual.';
                    $kelas[$i]['beda'] = true;
                } elseif (!$ikutSister && $s !== $k['status_academia']) {
                    $kelas[$i]['banding'] = "SISTER: $s; Academia: {$k['status_academia']}. Honor sementara mengikuti Academia, SISTER hanya pembanding.";
                    $kelas[$i]['beda'] = true;
                } elseif ($s === 'Selesai' && $k['status_academia'] === 'Beban lebih') {
                    $kelas[$i]['kelebihan_academia'] = ['s100' => $k['s100'], 's50' => $k['s50'], 'tdk' => $k['tdk']];
                    $kelas[$i]['s100'] = $kelas[$i]['s50'] = $kelas[$i]['tdk'] = 0.0;
                    $kelas[$i]['banding'] = 'SISTER: Selesai; Academia mencatat kelebihan. Honor kelebihan mengikuti SISTER (dinolkan).';
                    $kelas[$i]['beda'] = true;
                } elseif ($s === 'Beban lebih' && $k['status_academia'] === 'Selesai') {
                    $kelas[$i]['banding'] = 'SISTER: Beban lebih; Academia tidak mencatat kelebihan. Angka tidak diubah, periksa distribusi SKS.';
                    $kelas[$i]['beda'] = true;
                }
            }
        }
        foreach ($kelas as $k) {
            if ($k['beda']) {
                $ring['jumlahBeda']++;
                $ring['daftarBeda'][] = ['mataKuliah' => $k['mata_kuliah'], 'kelas' => $k['kelas'], 'sister' => $k['status_sister'],
                    'academia' => $k['status_academia'], 'catatan' => $k['banding']];
            }
        }

        return [$kelas, $ring];
    }
}