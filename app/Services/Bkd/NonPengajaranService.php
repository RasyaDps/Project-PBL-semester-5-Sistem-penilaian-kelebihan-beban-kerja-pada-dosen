<?php

namespace App\Services\Bkd;

use App\Services\SisterClient;
use Illuminate\Support\Facades\DB;

/**
 * Data non-pengajaran dan penunjang SATU dosen pada SATU semester, disimpan ke kegiatan_non_pengajaran.
 * Dasar tabel = baris BKD (seperti kelas_bkd untuk pengajaran). Tiap baris BKD dicocokkan ke aktivitas di
 * /bimbingan_mahasiswa, /pengujian_mahasiswa, atau /penunjang_lain untuk mengisi detailnya (judul aktivitas,
 * semester, jumlah dosen, mahasiswa). Yang tidak ketemu pasangannya: kolom detail dibiarkan NULL.
 * Hanya semester dengan simpulan asesor "M". Honor belum dihitung di sini.
 *
 * Sumber BKD:
 *  /bkd/ajar     id_katgiat 110402, 110403, 110300, 110501, 110502, 110601
 *  /bkd/tunjang  id_katgiat 141100 yang menyebut seminar proposal
 * Field BKD yang dipakai: nm_sdm, id_katgiat, judul_keg, nm_kat, stat_kegiatan, beban_sks, nilai.
 */
class NonPengajaranService
{
    public const KAT_AJAR = ['110402', '110403', '110300', '110501', '110502', '110601'];
    public const KAT_TUNJANG = '141100';
    private const KAT_PEMBIMBING_AKADEMIK = '110601';

    private ?string $nama = null;

    public function __construct(private SisterClient $sister)
    {
    }

    /** @return array{status:string,pesan:array,jumlah:int} status: ok | kosong | gagal */
    public function proses(string $idSdm, string $smt, ?string $nip = null, ?string $nama = null): array
    {
        $hasil = ['status' => 'ok', 'pesan' => [], 'jumlah' => 0];
        $this->nama = $nama;

        try {
            if (!$this->memenuhi($idSdm, $smt)) {
                $hasil['status'] = 'kosong';
                $hasil['pesan'][] = 'Semester tidak memenuhi (simpulan asesor bukan M) atau tidak ada laporan BKD.';

                return $hasil;
            }
            [$ajar, $tunjang] = $this->bkd($idSdm, $smt);
            $baris = [];
            if ($ajar) {
                $pool = array_merge(
                    $this->aktivitas($idSdm, $smt, 'bimbingan_mahasiswa', 'bimbingan', 'jenis_bimbingan'),
                    $this->aktivitas($idSdm, $smt, 'pengujian_mahasiswa', 'pengujian', 'jenis_pengujian'),
                );
                foreach ($ajar as $b) {
                    [$a, $cara] = $this->cocokAjar($b, $pool);
                    $baris[] = $this->barisBkd('bkd_ajar', $idSdm, $smt, $nip, $b, $a, $cara);
                }
            }
            if ($tunjang) {
                $pool = $this->penunjangLain($idSdm, $smt);
                foreach ($tunjang as $b) {
                    [$a, $cara] = $this->cocokTunjang($b, $pool, count($tunjang));
                    $baris[] = $this->barisBkd('bkd_tunjang', $idSdm, $smt, $nip, $b, $a, $cara);
                }
            }
        } catch (\Throwable $e) {
            $hasil['status'] = 'gagal';
            $hasil['pesan'][] = $e->getMessage();

            return $hasil;
        }

        if (!$baris) {
            $hasil['status'] = 'kosong';

            return $hasil;
        }

        DB::transaction(function () use ($idSdm, $smt, $baris) {
            DB::table('kegiatan_non_pengajaran')->where('id_sdm', $idSdm)->where('id_smt', $smt)->delete();
            foreach (array_chunk($baris, 200) as $bagian) {
                DB::table('kegiatan_non_pengajaran')->insert($bagian);
            }
        });
        $hasil['jumlah'] = count($baris);
        $tanpa = count(array_filter($baris, fn ($r) => $r['id_aktivitas'] === null));
        if ($tanpa) {
            $hasil['pesan'][] = "$tanpa dari " . count($baris) . ' baris BKD belum ketemu pasangan aktivitasnya.';
        }

        return $hasil;
    }

    private function memenuhi(string $idSdm, string $smt): bool
    {
        foreach ($this->sister->laporanAkhirBkd($idSdm) as $r) {
            if ((string) ($r['id_smt'] ?? '') === $smt) {
                return strtoupper(trim((string) ($r['simpulan_asesor'] ?? ''))) === 'M';
            }
        }

        return false;
    }

    /** @return array{0:array,1:array} [baris /bkd/ajar terpilih, baris /bkd/tunjang sempro] */
    private function bkd(string $idSdm, string $smt): array
    {
        $ajar = array_values(array_filter(
            $this->sister->bkdAjar($idSdm, $smt),
            fn ($r) => in_array((string) ($r['id_katgiat'] ?? ''), self::KAT_AJAR, true)
        ));
        $tunjang = array_values(array_filter(
            $this->daftar('/bkd/tunjang', ['id_sdm' => $idSdm, 'id_smt' => $smt]),
            fn ($r) => (string) ($r['id_katgiat'] ?? '') === self::KAT_TUNJANG
                && $this->sempro([$r['nm_kat'] ?? '', $r['judul_keg'] ?? ''])
        ));

        return [$ajar, $tunjang];
    }

    /**
     * Cocokkan satu baris BKD pengajaran ke aktivitas bimbingan/pengujian yang belum terpakai.
     * Syarat: kategori sama (nm_kat BKD = kategori_kegiatan dosen di aktivitas). Lalu:
     *  - nama mahasiswa aktivitas muncul di judul_keg BKD (judul BKD memuat nama mahasiswa), atau
     *  - pembimbing akademik (110601) dengan tepat satu kandidat.
     * Selain itu NULL (tidak menebak).
     */
    private function cocokAjar(array $b, array &$pool): array
    {
        $kat = $this->norm($b['nm_kat'] ?? '');
        $judul = $this->norm($b['judul_keg'] ?? '');
        $kandidat = [];
        foreach ($pool as $i => $a) {
            if (!$a['dipakai'] && $kat !== '' && $this->sama($kat, $this->norm($a['kategori_dosen']))) {
                $kandidat[] = $i;
            }
        }
        foreach ($kandidat as $i) {
            foreach ($pool[$i]['mahasiswa'] as $m) {
                $n = $this->norm($m['nama'] ?? '');
                if ($n !== '' && str_contains($judul, $n)) {
                    $pool[$i]['dipakai'] = true;

                    return [$pool[$i], 'nama_mahasiswa'];
                }
            }
        }
        if (count($kandidat) === 1 && (string) ($b['id_katgiat'] ?? '') === self::KAT_PEMBIMBING_AKADEMIK) {
            $pool[$kandidat[0]]['dipakai'] = true;

            return [$pool[$kandidat[0]], 'kategori_tunggal'];
        }

        return [null, null];
    }

    /** Baris BKD penunjang: cocok bila judul saling memuat; atau satu-satunya baris BKD dan satu-satunya kandidat. */
    private function cocokTunjang(array $b, array &$pool, int $jumlahBkd): array
    {
        $judul = $this->norm($b['judul_keg'] ?? '');
        $bebas = array_keys(array_filter($pool, fn ($a) => !$a['dipakai']));
        foreach ($bebas as $i) {
            $n = $this->norm($pool[$i]['judul']);
            if ($n !== '' && $judul !== '' && (str_contains($judul, $n) || str_contains($n, $judul))) {
                $pool[$i]['dipakai'] = true;

                return [$pool[$i], 'judul'];
            }
        }
        if ($jumlahBkd === 1 && count($bebas) === 1) {
            $pool[$bebas[0]]['dipakai'] = true;

            return [$pool[$bebas[0]], 'kandidat_tunggal'];
        }

        return [null, null];
    }

    private function barisBkd(string $sumber, string $idSdm, string $smt, ?string $nip, array $b, ?array $a, ?string $cara): array
    {
        $now = now();

        return [
            'nip' => $nip,
            'nama_dosen' => $b['nm_sdm'] ?? $this->nama,
            'id_sdm' => $idSdm, 'id_smt' => $smt, 'sumber' => $sumber,
            'id_katgiat' => (string) ($b['id_katgiat'] ?? ''),
            'kategori' => $b['nm_kat'] ?? null,
            'judul' => $b['judul_keg'] ?? null,
            'sks' => isset($b['beban_sks']) && is_numeric($b['beban_sks']) ? $b['beban_sks'] : null,
            'nilai' => isset($b['nilai']) && is_numeric($b['nilai']) ? $b['nilai'] : null,
            'status_kegiatan' => $b['stat_kegiatan'] ?? null,
            // detail dari aktivitas pasangannya (NULL bila tidak ketemu)
            'id_aktivitas' => $a['id'] ?? null,
            'judul_aktivitas' => $a['judul'] ?? null,
            'jenis' => $a['jenis'] ?? null,
            'program_studi' => $a['program_studi'] ?? null,
            'semester_aktivitas' => $a['semester'] ?? null,
            'urutan_dosen' => $a['urutan'] ?? null,
            'kategori_dosen' => $a['kategori_dosen'] ?? null,
            'tanggal_mulai' => $a['tanggal_mulai'] ?? null,
            'tanggal_selesai' => $a['tanggal_selesai'] ?? null,
            'dosen' => $a ? json_encode($a['dosen']) : null,
            'jumlah_dosen' => $a ? count($a['dosen']) : null,
            'mahasiswa' => $a ? json_encode($a['mahasiswa']) : null,
            'jumlah_mahasiswa' => $a ? count($a['mahasiswa']) : 0,
            'cara_cocok' => $cara,
            'created_at' => $now, 'updated_at' => $now,
        ];
    }

    /** Aktivitas bimbingan/pengujian (sumber PDDIKTI) beserta detailnya (dosen dan mahasiswa). */
    private function aktivitas(string $idSdm, string $smt, string $ep, string $sumber, string $kolomJenis): array
    {
        $out = [];
        foreach ($this->daftar("/$ep", ['id_sdm' => $idSdm, 'id_semester' => $smt]) as $a) {
            $d = !empty($a['id']) ? $this->sister->get("/$ep/{$a['id']}") : [];
            $dosen = array_map(fn ($x) => [
                'id_sdm' => $x['id_sdm'] ?? null, 'nama' => $x['nama'] ?? null,
                'kategori_kegiatan' => $x['kategori_kegiatan'] ?? null, 'urutan' => $x['urutan'] ?? null,
            ], $d['dosen'] ?? $a['dosen'] ?? []);
            $mhs = array_map(fn ($m) => [
                'nama' => $m['nama'] ?? null, 'nomor_induk' => $m['nomor_induk'] ?? null, 'peran' => $m['peran'] ?? null,
            ], $d['mahasiswa'] ?? $a['mahasiswa'] ?? []);
            $saya = null;
            foreach ($dosen as $x) {
                if ((string) ($x['id_sdm'] ?? '') === $idSdm) {
                    $saya = $x;
                }
            }
            $out[] = [
                'sumber' => $sumber,
                'id' => $a['id'] ?? null,
                'judul' => $d['judul'] ?? $a['judul'] ?? null,
                'jenis' => $d[$kolomJenis] ?? $a[$kolomJenis] ?? null,
                'program_studi' => $d['program_studi'] ?? $a['program_studi'] ?? null,
                'semester' => $d['semester'] ?? $a['semester'] ?? null,
                'urutan' => isset($saya['urutan']) && is_numeric($saya['urutan']) ? (int) $saya['urutan'] : null,
                'kategori_dosen' => $saya['kategori_kegiatan'] ?? '',
                'tanggal_mulai' => null, 'tanggal_selesai' => null,
                'dosen' => $dosen, 'mahasiswa' => $mhs, 'dipakai' => false,
            ];
        }

        return $out;
    }

    /** /penunjang_lain tanpa filter semester: ambil yang tanggalnya beririsan, lalu hanya seminar proposal 141100. */
    private function penunjangLain(string $idSdm, string $smt): array
    {
        [$awal, $akhir] = self::rentang($smt);
        $semua = [];
        for ($hal = 1; $hal <= 30; $hal++) {
            $r = $this->daftar('/penunjang_lain', ['id_sdm' => $idSdm, 'per_page' => 100, 'page' => $hal]);
            $semua = array_merge($semua, $r);
            if (count($r) < 100) {
                break;
            }
        }
        $out = [];
        foreach ($semua as $a) {
            $m = $a['tanggal_mulai'] ?? null;
            $s = $a['tanggal_selesai'] ?? null;
            if (empty($a['id']) || ($m && $m > $akhir) || ($s && $s < $awal)) {
                continue;
            }
            $d = $this->sister->get("/penunjang_lain/{$a['id']}");
            if ((string) ($d['id_kategori_kegiatan'] ?? '') !== self::KAT_TUNJANG
                || !$this->sempro([$d['kategori_kegiatan'] ?? '', $d['jenis_kepanitiaan'] ?? '', $a['nama'] ?? ''])) {
                continue;
            }
            $out[] = [
                'sumber' => 'penunjang_lain',
                'id' => $a['id'],
                'judul' => $a['nama'] ?? null,
                'jenis' => $d['jenis_kepanitiaan'] ?? null,
                'program_studi' => null,
                'semester' => null,
                'urutan' => null,
                'kategori_dosen' => $a['peran'] ?? '',   // peran dosen pada kegiatan
                'tanggal_mulai' => $m ?: null,
                'tanggal_selesai' => $s ?: null,
                'dosen' => is_array($d['anggota_dosen'] ?? null) ? $d['anggota_dosen'] : [],
                'mahasiswa' => [], 'dipakai' => false,
            ];
        }

        return $out;
    }

    private function norm(?string $t): string
    {
        return trim(preg_replace('/\s+/', ' ', mb_strtoupper((string) $t)));
    }

    /** Sama persis, atau salah satu awalan dari yang lain (teks BKD kadang terpotong). */
    private function sama(string $a, string $b): bool
    {
        return $a !== '' && $b !== '' && ($a === $b || str_starts_with($a, $b) || str_starts_with($b, $a));
    }

    /** Ganjil: 1 Agu - 31 Jan; genap: 1 Feb - 31 Jul. */
    public static function rentang(string $smt): array
    {
        $t = (int) substr($smt, 0, 4);

        return substr($smt, 4, 1) === '1' ? ["$t-08-01", ($t + 1) . '-01-31'] : [($t + 1) . '-02-01', ($t + 1) . '-07-31'];
    }

    /** 141100 dipakai kegiatan lain juga, jadi hanya yang menyebut seminar proposal. */
    private function sempro(array $teks): bool
    {
        return (bool) preg_match('/seminar\s+proposal|sempro/i', implode(' ', array_map('strval', $teks)));
    }

    private function daftar(string $path, array $query): array
    {
        $r = $this->sister->get($path, $query);

        return array_is_list($r) ? $r : (is_array($r['data'] ?? null) ? $r['data'] : []);
    }
}