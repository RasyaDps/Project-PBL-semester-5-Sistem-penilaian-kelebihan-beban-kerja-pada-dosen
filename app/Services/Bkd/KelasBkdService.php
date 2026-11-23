<?php

namespace App\Services\Bkd;

use App\Services\SisterClient;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Menarik daftar kelas pengajaran dari BKD untuk SATU dosen pada SATU semester, lengkap dengan
 * status Selesai / Beban lebih. Hanya semester dengan simpulan asesor "M" yang diproses.
 *
 * Sumber data (lewat SisterClient):
 *   laporanAkhirBkd()   /bkd/laporan_akhir_bkd -> simpulan_asesor (harus "M") dan id_jabfung semester itu
 *   bkdAjar()           /bkd/ajar              -> id_katgiat 110100 (pengajaran), stat_kegiatan Selesai / Beban lebih
 *   pengajaran()        /pengajaran            -> kelas, kode MK, SKS
 *   detailPengajaran()  /pengajaran/{id}       -> nama_program_studi, tatap_muka_realisasi
 * Jabfung/golongan dosen pada semester itu (untuk tarif) diambil bila ada mata kuliah campuran atau kelas Beban lebih (untuk tarif honor).
 */
class KelasBkdService
{
    const ID_KATGIAT_AJAR = '110100';

    private $sister;
    private $petaJabfung = null;
    private $riwayat = [];

    /** Pesan untuk ditampilkan ke pengguna (mis. semester tidak memenuhi). */
    public $pesan = [];

    /**
     * Snapshot jabfung/golongan dari tabel dosen_semester (id_sdm + id_smt), diisi pemanggil.
     * Kalau ada, dipakai lebih dulu; SISTER (riwayat) hanya jadi cadangan.
     * @var array|null ['jabatan_fungsional' => ..., 'golongan' => ...]
     */
    public $snapshot = null;

    public function __construct(SisterClient $sister)
    {
        $this->sister = $sister;
    }

    /** Pencarian pelengkap (jabfung/golongan/detail kelas): kalau SISTER gagal, dicatat di log dan dianggap kosong. */
    private function toleran(callable $ambil): array
    {
        try {
            return $ambil();
        } catch (RuntimeException $e) {
            Log::warning('SISTER: ' . $e->getMessage());
            return [];
        }
    }

    /** 20251 -> 2026-01-31 (ganjil 2025/2026), 20252 -> 2026-08-31 (genap). Untuk memilih jabfung/golongan yang berlaku. */
    public static function akhirSemester(string $smt): ?string
    {
        if (!preg_match('/^(\d{4})([12])$/', $smt, $m)) {
            return null;
        }
        return ($m[1] + 1) . ($m[2] === '1' ? '-01-31' : '-08-31');
    }

    /** @return array|null baris laporan akhir BKD untuk semester itu bila simpulan_asesor = M */
    private function laporanMemenuhi(string $idSdm, string $smt): ?array
    {
        foreach ($this->sister->laporanAkhirBkd($idSdm) as $r) {
            if ((string) ($r['id_smt'] ?? '') === $smt) {
                return strtoupper(trim((string) ($r['simpulan_asesor'] ?? ''))) === 'M' ? $r : null;
            }
        }
        return null;
    }

    private function petaJabfung(): array
    {
        if ($this->petaJabfung === null) {
            $this->petaJabfung = [];
            foreach ($this->toleran(function () {
                return $this->sister->referensiJabatanFungsional();
            }) as $r) {
                if (isset($r['id'], $r['nama'])) {
                    $this->petaJabfung[(string) $r['id']] = trim($r['nama']);
                }
            }
        }
        return $this->petaJabfung;
    }

    /** Riwayat (jabfung / kepangkatan) dengan tanggal_mulai terbaru yang sudah berlaku pada akhir semester. */
    private function riwayatPada(string $jenis, string $idSdm, string $smt): ?array
    {
        $kunci = "$jenis|$idSdm";
        if (!isset($this->riwayat[$kunci])) {
            $this->riwayat[$kunci] = array_values(array_filter(
                $this->toleran(function () use ($jenis, $idSdm) {
                    return $jenis === 'jabfung'
                        ? $this->sister->riwayatJabatanFungsional($idSdm)
                        : $this->sister->riwayatKepangkatan($idSdm);
                }),
                function ($d) {
                    return !empty($d['tanggal_mulai']);
                }
            ));
        }
        $batas = self::akhirSemester($smt);
        $terpilih = null;
        foreach ($this->riwayat[$kunci] as $d) {
            if (($batas === null || (string) $d['tanggal_mulai'] <= $batas)
                && ($terpilih === null || (string) $d['tanggal_mulai'] > (string) $terpilih['tanggal_mulai'])) {
                $terpilih = $d;
            }
        }
        return $terpilih;
    }

    /** @return array [jabfung|null, golongan|null] pada semester itu */
    private function jabfungDanGolongan(string $idSdm, string $smt, $idJabfung): array
    {
        $snapJab = $this->snapshot['jabatan_fungsional'] ?? null;
        $snapGol = $this->snapshot['golongan'] ?? null;
        if ($snapJab && $snapGol) {
            return [PenentuStatusKelas::bersihkanJabfung($snapJab), PenentuStatusKelas::formatGolongan($snapGol)];
        }
        $jab = $snapJab ?: (($idJabfung !== null && $idJabfung !== '') ? ($this->petaJabfung()[(string) $idJabfung] ?? null) : null);
        if (!$jab) {
            $r = $this->riwayatPada('jabfung', $idSdm, $smt);
            $jab = $r ? ($r['jabatan_fungsional'] ?? null) : null;
        }
        $jab = $jab ? PenentuStatusKelas::bersihkanJabfung($jab) : null;
        $r = $snapGol ? null : $this->riwayatPada('pangkat', $idSdm, $smt);
        $gol = $snapGol ? PenentuStatusKelas::formatGolongan($snapGol)
            : (($r && !empty($r['pangkat_golongan'])) ? PenentuStatusKelas::formatGolongan($r['pangkat_golongan']) : null);
        return [$jab, $gol];
    }

    /**
     * @param array|null $tarif hasil PenentuStatusKelas::indeksTarif(), null bila tarif belum tersedia
     * @return array baris siap simpan ke tabel kelas_bkd (kosong bila semester tidak memenuhi / tidak ada pengajaran)
     */
    public function tarik(string $idSdm, string $smt, ?string $namaSdm, ?array $tarif): array
    {
        $this->pesan = [];
        $lap = $this->laporanMemenuhi($idSdm, $smt);
        if (!$lap) {
            $this->pesan[] = "Semester $smt tidak ditemukan atau simpulan asesornya bukan 'M'.";
            return [];
        }

        // 1) Status per mata kuliah dari BKD
        $hitung = [];
        foreach ($this->sister->bkdAjar($idSdm, $smt) as $r) {
            if ((string) ($r['id_katgiat'] ?? '') !== self::ID_KATGIAT_AJAR) {
                continue;
            }
            $st = PenentuStatusKelas::norm($r['stat_kegiatan'] ?? '');
            if ($st !== 'selesai' && $st !== 'beban lebih') {
                continue;
            }
            $kunci = PenentuStatusKelas::norm($r['judul_keg'] ?? '');
            if (!isset($hitung[$kunci])) {
                $hitung[$kunci] = ['selesai' => 0, 'lebih' => 0, 'pakai' => false, 'mk' => $r['judul_keg'] ?? null, 'sks' => $r['beban_sks'] ?? null];
            }
            $hitung[$kunci][$st === 'selesai' ? 'selesai' : 'lebih']++;
        }

        // 2) Kelas dari /pengajaran, dicocokkan dengan BKD lewat nama mata kuliah
        $baris = [];
        foreach ($this->sister->pengajaran($idSdm, $smt) as $k) {
            $kunci = PenentuStatusKelas::norm($k['mata_kuliah'] ?? '');
            if (!isset($hitung[$kunci])) {
                continue;
            }
            $hitung[$kunci]['pakai'] = true;
            $detail = [];
            if (!empty($k['id'])) {
                $detail = $this->toleran(function () use ($k) {
                    return $this->sister->detailPengajaran((string) $k['id']);
                });
            }
            $realisasi = isset($detail['tatap_muka_realisasi']) && is_numeric($detail['tatap_muka_realisasi'])
                ? (int) $detail['tatap_muka_realisasi'] : null;
            $baris[] = [
                'id_sdm' => $idSdm, 'nama_sdm' => $namaSdm, 'id_smt' => $smt, 'semester' => $k['semester'] ?? null,
                'kode_mata_kuliah' => $k['kode_mata_kuliah'] ?? null, 'mata_kuliah' => $k['mata_kuliah'] ?? null,
                'kelas' => $k['kelas'] ?? null,
                'jenis_kelas' => PenentuStatusKelas::jenisKelas($k['kelas'] ?? null, $detail['nama_program_studi'] ?? null, $k['kode_mata_kuliah'] ?? null),
                'sks' => isset($k['sks']) && is_numeric($k['sks']) ? $k['sks'] : null,
                'nama_program_studi' => $detail['nama_program_studi'] ?? null,
                'tatap_muka_realisasi' => $realisasi,
                'status_team_teaching' => $realisasi === null ? 'Tidak diketahui'
                    : ($realisasi < PenentuStatusKelas::TATAP_MUKA_NORMAL ? 'Team teaching' : 'Non team teaching'),
                // 16 minggu dibagi tatap muka per dosen: 16 -> 1 dosen, 8 -> 2 dosen, 5/6 -> 3 dosen
                'jumlah_dosen' => ($realisasi !== null && $realisasi > 0)
                    ? max(1, (int) round(PenentuStatusKelas::TATAP_MUKA_NORMAL / $realisasi)) : null,
                '_kunci' => $kunci,
            ];
        }
        // Mata kuliah ada di BKD tetapi tidak ada kelasnya di /pengajaran: tetap dicatat (kelas kosong)
        foreach ($hitung as $kunci => $h) {
            if (!$h['pakai']) {
                $baris[] = [
                    'id_sdm' => $idSdm, 'nama_sdm' => $namaSdm, 'id_smt' => $smt, 'semester' => null,
                    'kode_mata_kuliah' => null, 'mata_kuliah' => $h['mk'], 'kelas' => null, 'jenis_kelas' => null,
                    'sks' => is_numeric($h['sks']) ? $h['sks'] : null, 'nama_program_studi' => null,
                    'tatap_muka_realisasi' => null, 'status_team_teaching' => null, 'jumlah_dosen' => null, '_kunci' => $kunci,
                ];
            }
        }

        // 3) Status BKD + penentuan kelas mana yang Beban lebih bila satu mata kuliah campuran
        $kelompok = [];
        foreach ($baris as $i => $b) {
            $kelompok[$b['_kunci']][] = $i;
        }
        $idJabfung = $lap['id_jabfung'] ?? null;
        $cacheJab = null;
        $jabGol = function () use ($idSdm, $smt, $idJabfung, &$cacheJab) {
            return $cacheJab = $cacheJab ?: $this->jabfungDanGolongan($idSdm, $smt, $idJabfung);
        };

        foreach ($kelompok as $kunci => $indeks) {
            $selesai = $hitung[$kunci]['selesai'];
            $lebih = $hitung[$kunci]['lebih'];
            $kls = [];
            foreach ($indeks as $i) {
                $kls[$i] = ['kelas' => $baris[$i]['kelas'], 'jenis_kelas' => $baris[$i]['jenis_kelas']];
            }
            $hasil = PenentuStatusKelas::tentukan($kls, $selesai, $lebih, $jabGol, $tarif);
            foreach ($indeks as $i) {
                $baris[$i] += [
                    'status_bkd' => $lebih === 0 ? 'Selesai' : ($selesai === 0 ? 'Beban lebih' : 'Campuran'),
                    'bkd_selesai' => $selesai,
                    'bkd_beban_lebih' => $lebih,
                ];
                $baris[$i] = array_merge($baris[$i], $hasil[$i]);
                unset($baris[$i]['_kunci']);
            }
        }

        // 4) Kelas yang murni Beban lebih belum punya tarif (tarif hanya dicari untuk matkul campuran).
        //    Honor butuh tarif tiap kelas Beban lebih, jadi dilengkapi di sini.
        if ($tarif) {
            foreach ($baris as $i => $b) {
                if ($b['status_hasil'] !== 'Beban lebih' || $b['tarif_honor'] !== null) {
                    continue;
                }
                list($jab, $gol) = $jabGol();
                if (!$jab) {
                    $baris[$i]['catatan'] = trim(($b['catatan'] ?? '') . ' jabatan fungsional dosen tidak ditemukan, tarif tidak dapat dicari');
                    continue;
                }
                list($h, $catatan) = PenentuStatusKelas::cariTarif($tarif, (string) $b['jenis_kelas'], $jab, $gol);
                $baris[$i]['jabatan_fungsional'] = $jab;
                $baris[$i]['golongan'] = $gol;
                if ($h === null) {
                    $baris[$i]['catatan'] = trim(($b['catatan'] ?? '') . ' ' . $catatan);
                } else {
                    $baris[$i]['tarif_honor'] = $h;
                }
            }
        }

        usort($baris, function ($a, $b) {
            return [$a['mata_kuliah'], $a['kelas'] === null, (string) $a['kelas']]
                <=> [$b['mata_kuliah'], $b['kelas'] === null, (string) $b['kelas']];
        });
        return $baris;
    }
}