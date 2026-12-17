<?php

namespace App\Services\Bkd;

use App\Services\SisterClient;
use Illuminate\Support\Facades\DB;

/**
 * Data non-pengajaran dan penunjang SATU dosen pada SATU semester, disimpan ke kegiatan_non_pengajaran.
 * Dasar tabel = baris BKD (seperti kelas_bkd untuk pengajaran). Tiap baris BKD dicocokkan ke aktivitas di
 * /bimbingan_mahasiswa, /pengujian_mahasiswa, atau /penunjang_lain untuk mengisi detailnya (judul aktivitas,
 * semester, jumlah dosen, mahasiswa). Yang tidak ketemu pasangannya: kolom detail dibiarkan NULL.
 * Data ditarik untuk semua semester; bila simpulan asesor bukan "M" (atau laporan tidak ada) honor yang seharusnya dibayar ditahan (status cek) dengan catatan.
 *
 * Sumber BKD:
 *  /bkd/ajar     id_katgiat 110402/110406 (tesis utama/pendamping), 110403/110407 (skripsi utama/pendamping),
 *                110404/110408 (TA utama/pendamping), 110300, 110501, 110502, 110601
 *                (110601 hanya status Selesai; pembimbing utama tesis 110402 "Beban lebih" didahulukan)
 *  /bkd/tunjang  id_katgiat 141100 yang menyebut seminar proposal
 * Field BKD yang dipakai: nm_sdm, id_katgiat, judul_keg, nm_kat, stat_kegiatan, beban_sks, nilai.
 */
class NonPengajaranService
{
    public const KAT_AJAR = ['110402', '110406', '110403', '110407', '110404', '110408', '110300', '110501', '110502', '110601'];
    public const KAT_TUNJANG = '141100';
    private const KAT_PEMBIMBING_AKADEMIK = '110601';
    /** Kemiripan judul minimum (0-1) agar dianggap pasangan. */
    private const AMBANG_JUDUL = 0.9;

    private ?string $nama = null;
    /** Jumlah baris BKD 110601 (semua status) pada semester yang sedang diproses. */
    private int $jumlahPaBkd = 0;

    public function __construct(private SisterClient $sister)
    {
    }

    /** @return array{status:string,pesan:array,jumlah:int} status: ok | kosong | gagal */
    public function proses(string $idSdm, string $smt, ?string $nip = null, ?string $nama = null): array
    {
        $hasil = ['status' => 'ok', 'pesan' => [], 'jumlah' => 0];
        $this->nama = $nama;

        try {
            // Data tetap ditarik walau simpulan asesor bukan M atau laporan belum ada; honornya ditahan dan diberi catatan.
            [$memenuhi, $simpulan, $adaLaporan] = $this->simpulanBkd($idSdm, $smt);
            $alasanTahan = null;
            if (!$memenuhi) {
                $alasanTahan = $adaLaporan
                    ? 'Simpulan asesor BKD SISTER bukan "M" (' . ($simpulan ?: 'kosong') . '): honor ditahan, periksa sebelum disetujui.'
                    : 'Laporan akhir BKD semester ini tidak ditemukan di SISTER: honor ditahan, periksa sebelum disetujui.';
                $hasil['pesan'][] = $alasanTahan;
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

        // honor per baris (tarif SBM Gol IV/III); honor hanya dosen tetap
        $tarif = DB::table('tarif_non_pengajaran')->get()->keyBy('kode')->map(fn ($r) => (array) $r)->all();
        $jenis = HonorKelasService::jenisDosen($nip);
        $golongan = $this->golongan($idSdm, $smt, $nip);
        if (!$tarif) {
            $hasil['pesan'][] = 'Master Tarif Non-Pengajaran kosong: honor tidak dihitung (jalankan TarifNonPengajaranSeeder).';
        }
        if ($golongan === null) {
            $hasil['pesan'][] = 'Golongan dosen belum diketahui: honor non-pengajaran ditandai cek.';
        }
        $baris = array_map(fn ($r) => array_merge($r, HonorNonPengajaran::hitung($r, $tarif, $golongan, $jenis)), $baris);
        if ($alasanTahan) {
            // yang semula akan dibayar ditahan (status cek, tanpa honor); yang memang tidak dibayar dibiarkan
            $baris = array_map(function ($r) use ($alasanTahan) {
                if (($r['status_honor'] ?? null) === 'dibayar') {
                    $r['honor'] = null;
                    $r['jumlah_dibayar'] = null;
                    $r['status_honor'] = 'cek';
                    $r['catatan_honor'] = $alasanTahan;
                }

                return $r;
            }, $baris);
        }

        DB::transaction(function () use ($idSdm, $smt, $baris) {
            DB::table('kegiatan_non_pengajaran')->where('id_sdm', $idSdm)->where('id_smt', $smt)->delete();
            foreach (array_chunk($baris, 200) as $bagian) {
                DB::table('kegiatan_non_pengajaran')->insert($bagian);
            }
        });
        // data sudah diverifikasi Keuangan tetapi honor berubah setelah ditarik ulang: status dikembalikan
        foreach ([VerifikasiHonor::NON_PENGAJARAN, VerifikasiHonor::PENUNJANG] as $jenisVerifikasi) {
            if ($pesanVerifikasi = VerifikasiHonor::periksaUlang($jenisVerifikasi, $idSdm, $smt)) {
                $hasil['pesan'][] = $pesanVerifikasi;
            }
        }
        $hasil['jumlah'] = count($baris);
        $tanpa = count(array_filter($baris, fn ($r) => $r['id_aktivitas'] === null));
        if ($tanpa) {
            $hasil['pesan'][] = "$tanpa dari " . count($baris) . ' baris BKD belum ketemu pasangan aktivitasnya.';
        }

        return $hasil;
    }

    /** Golongan dosen pada semester itu: snapshot dosen_semester dulu, lalu data pegawai. */
    private function golongan(string $idSdm, string $smt, ?string $nip): ?string
    {
        $g = DB::table('dosen_semester')->where('id_sdm', $idSdm)->where('id_smt', $smt)->value('golongan');
        if (!$g && $nip && \Illuminate\Support\Facades\Schema::hasColumn('pegawai', 'golongan')) {
            // data pegawai hasil tarikan Academia
            $g = DB::table('pegawai')->where('nip', $nip)->value('golongan');
        }

        return $g ? (string) $g : null;
    }

    /** @return array{0:bool,1:?string,2:bool} [memenuhi (simpulan M), simpulan asesor, ada laporan semester itu] */
    private function simpulanBkd(string $idSdm, string $smt): array
    {
        foreach ($this->sister->laporanAkhirBkd($idSdm) as $r) {
            if ((string) ($r['id_smt'] ?? '') === $smt) {
                $simpulan = strtoupper(trim((string) ($r['simpulan_asesor'] ?? ''))) ?: null;

                return [$simpulan === 'M', $simpulan, true];
            }
        }

        return [false, null, false];
    }

    /** @return array{0:array,1:array} [baris /bkd/ajar terpilih, baris /bkd/tunjang sempro] */
    private function bkd(string $idSdm, string $smt): array
    {
        $semuaAjar = $this->sister->bkdAjar($idSdm, $smt);
        $this->jumlahPaBkd = count(array_filter($semuaAjar, fn ($r) => (string) ($r['id_katgiat'] ?? '') === self::KAT_PEMBIMBING_AKADEMIK));
        $ajar = array_values(array_filter(
            $semuaAjar,
            fn ($r) => in_array((string) ($r['id_katgiat'] ?? ''), self::KAT_AJAR, true)
                // pembimbing akademik: hanya yang berstatus Selesai
                && ((string) ($r['id_katgiat'] ?? '') !== self::KAT_PEMBIMBING_AKADEMIK
                    || $this->norm($r['stat_kegiatan'] ?? '') === 'SELESAI')
        ));
        // pembimbing utama tesis: yang berstatus Beban lebih didahulukan (urutan simpan dan urutan pencocokan)
        $utamaTesis = fn ($r) => (string) ($r['id_katgiat'] ?? '') === '110402' && str_contains($this->norm($r['nm_kat'] ?? ''), 'UTAMA');
        usort($ajar, function ($a, $b) use ($utamaTesis) {
            $bobot = fn ($r) => $utamaTesis($r) && $this->norm($r['stat_kegiatan'] ?? '') === 'BEBAN LEBIH' ? 0 : 1;

            return $bobot($a) <=> $bobot($b);
        });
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
        $sekategori = [];
        foreach ($pool as $i => $a) {
            if ($kat !== '' && $this->sama($kat, $this->norm($a['kategori_dosen']))) {
                $sekategori[] = $i;
            }
        }
        // satu aktivitas boleh dipakai beberapa baris BKD (satu baris per mahasiswa), jadi nama tidak melihat "dipakai"
        foreach ($sekategori as $i) {
            foreach ($pool[$i]['mahasiswa'] as $m) {
                $n = $this->norm($m['nama'] ?? '');
                if ($n !== '' && str_contains($judul, $n)) {
                    $pool[$i]['dipakai'] = true;

                    return [$pool[$i], 'nama_mahasiswa'];
                }
            }
        }
        // judul BKD (judul_keg) dibandingkan dengan judul aktivitas (/bimbingan_mahasiswa judul), tanpa melihat kategori
        $terbaik = null;
        $skor = 0.0;
        foreach ($pool as $i => $a) {
            if ($a['dipakai']) {
                continue;
            }
            $x = $this->kemiripan($judul, $this->norm($a['judul']));
            if ($x > $skor) {
                [$skor, $terbaik] = [$x, $i];
            }
        }
        if ($terbaik !== null && $skor >= self::AMBANG_JUDUL) {
            $pool[$terbaik]['dipakai'] = true;

            return [$pool[$terbaik], 'judul'];
        }

        $bebas = array_values(array_filter($sekategori, fn ($i) => !$pool[$i]['dipakai']));
        if ((string) ($b['id_katgiat'] ?? '') === self::KAT_PEMBIMBING_AKADEMIK && $bebas) {
            if (count($bebas) === 1) {
                $pool[$bebas[0]]['dipakai'] = true;

                return [$pool[$bebas[0]], $this->jumlahPaBkd > 1 ? 'urutan' : 'kategori_tunggal'];
            }
            // beberapa kelas bimbingan akademik: BKD tidak punya kunci ke aktivitas, jadi dipasangkan menurut urutan
            // bila jumlah baris BKD sama dengan jumlah aktivitas
            if ($this->jumlahPaBkd === count($sekategori)) {
                $pool[$bebas[0]]['dipakai'] = true;

                return [$pool[$bebas[0]], 'urutan'];
            }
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

    /**
     * 1.0 bila judulnya sama persis (setelah dirapikan) atau salah satu memuat yang lain secara utuh.
     * Selain itu kemiripan kata (Jaccard) dikali 0.99, supaya yang sama persis selalu menang.
     * Semua kata dihitung, termasuk kode pendek seperti "6A" dan "6B", jadi kelas yang berbeda tidak dianggap sama.
     */
    private function kemiripan(string $a, string $b): float
    {
        $a = trim(preg_replace('/[^A-Z0-9]+/', ' ', $a));
        $b = trim(preg_replace('/[^A-Z0-9]+/', ' ', $b));
        if ($a === '' || $b === '') {
            return 0.0;
        }
        if ($a === $b || str_contains(" $a ", " $b ") || str_contains(" $b ", " $a ")) {
            return 1.0;
        }
        $ka = array_unique(explode(' ', $a));
        $kb = array_unique(explode(' ', $b));
        $gabung = count(array_unique(array_merge($ka, $kb)));

        return $gabung ? 0.99 * count(array_intersect($ka, $kb)) / $gabung : 0.0;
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