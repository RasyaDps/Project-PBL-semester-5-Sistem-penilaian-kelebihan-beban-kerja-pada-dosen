<?php

namespace App\Services\Bkd;

use App\Services\SisterClient;
use Illuminate\Support\Facades\DB;

/**
 * Menarik BKD akhir satu dosen satu semester dari SISTER hanya untuk PEMBANDING status pengajaran:
 *   /bkd/laporan_akhir_bkd -> simpulan asesor semester itu
 *   /bkd/ajar (id_katgiat 110100) -> status Selesai / Beban lebih per mata kuliah
 * Hanya 2 pemanggilan API per dosen. Hasil disimpan di bkd_laporan_sister dan bkd_ajar_sister.
 */
class BkdSisterService
{
    const ID_KATGIAT_AJAR = '110100';

    public function __construct(private SisterClient $sister)
    {
    }

    /** Kunci pencocokan nama mata kuliah SISTER <-> Academia: huruf kecil, hanya huruf dan angka. */
    public static function kunciMk($nama): string
    {
        return preg_replace('/[^a-z0-9]/', '', PenentuStatusKelas::norm($nama));
    }

    /** @return array {status: ok|gagal, simpulan: ?string, ada: bool, matkul: int, pesan: string[]} */
    public function proses(string $idSdm, string $smt): array
    {
        try {
            $ada = false;
            $simpulan = null;
            foreach ($this->sister->laporanAkhirBkd($idSdm) as $r) {
                if ((string) ($r['id_smt'] ?? '') === $smt) {
                    $ada = true;
                    $simpulan = strtoupper(trim((string) ($r['simpulan_asesor'] ?? ''))) ?: null;
                    break;
                }
            }
            $matkul = [];
            if ($ada && $simpulan === 'M') {
                foreach ($this->sister->bkdAjar($idSdm, $smt) as $r) {
                    if ((string) ($r['id_katgiat'] ?? '') !== self::ID_KATGIAT_AJAR) {
                        continue;
                    }
                    $st = PenentuStatusKelas::norm($r['stat_kegiatan'] ?? '');
                    if ($st !== 'selesai' && $st !== 'beban lebih') {
                        continue;
                    }
                    $judul = trim((string) ($r['judul_keg'] ?? ''));
                    $kunci = self::kunciMk($judul);
                    if ($kunci === '') {
                        continue;
                    }
                    $matkul[$kunci] ??= ['mata_kuliah' => $judul, 'selesai' => 0, 'beban_lebih' => 0,
                        'sks' => is_numeric($r['beban_sks'] ?? null) ? $r['beban_sks'] : null];
                    $matkul[$kunci][$st === 'selesai' ? 'selesai' : 'beban_lebih']++;
                }
            }
        } catch (\Throwable $e) {
            return ['status' => 'gagal', 'simpulan' => null, 'ada' => false, 'matkul' => 0,
                'pesan' => ['BKD SISTER (pembanding) gagal ditarik: ' . $e->getMessage()]];
        }

        $now = now();
        DB::transaction(function () use ($idSdm, $smt, $ada, $simpulan, $matkul, $now) {
            DB::table('bkd_laporan_sister')->updateOrInsert(
                ['id_sdm' => $idSdm, 'id_smt' => $smt],
                ['ada_laporan' => $ada, 'simpulan_asesor' => $simpulan, 'ditarik_pada' => $now, 'updated_at' => $now]
            );
            DB::table('bkd_ajar_sister')->where('id_sdm', $idSdm)->where('id_smt', $smt)->delete();
            $baris = [];
            foreach ($matkul as $kunci => $m) {
                $baris[] = ['id_sdm' => $idSdm, 'id_smt' => $smt, 'kunci' => $kunci, 'mata_kuliah' => $m['mata_kuliah'],
                    'selesai' => $m['selesai'], 'beban_lebih' => $m['beban_lebih'], 'sks' => $m['sks'],
                    'created_at' => $now, 'updated_at' => $now];
            }
            if ($baris) {
                DB::table('bkd_ajar_sister')->insert($baris);
            }
        });

        $pesan = [];
        if (!$ada) {
            $pesan[] = 'BKD SISTER: laporan akhir semester ini tidak ditemukan.';
        } elseif ($simpulan !== 'M') {
            $pesan[] = 'BKD SISTER: simpulan asesor bukan "M" (' . ($simpulan ?: 'kosong') . ').';
        }

        return ['status' => 'ok', 'simpulan' => $simpulan, 'ada' => $ada, 'matkul' => count($matkul), 'pesan' => $pesan];
    }
}