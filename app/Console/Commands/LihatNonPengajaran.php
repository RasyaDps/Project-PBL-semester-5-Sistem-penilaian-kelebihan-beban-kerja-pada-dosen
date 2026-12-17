<?php

namespace App\Console\Commands;

use App\Services\SisterClient;
use App\Support\SemesterHelper;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Melihat data mentah kegiatan non-pengajaran satu dosen pada satu semester, untuk merancang perhitungan honornya:
 *  - /bkd/ajar    : kegiatan BKD pengajaran dengan id_katgiat pembimbingan/penguji/PKL/pembimbing akademik
 *  - /bkd/tunjang : kegiatan BKD penunjang (141100 = seminar proposal)
 *  - /bimbingan_mahasiswa dan /pengujian_mahasiswa : daftar aktivitas beserta dosen (urutan) dan jumlah mahasiswa
 *  - /penunjang_lain : daftar kegiatan penunjang (tanpa filter semester) + detailnya (id_kategori_kegiatan, jenis, tingkat),
 *    hanya yang tanggalnya beririsan dengan semester
 * Nama dan NIM mahasiswa TIDAK ditulis ke layar maupun file (hanya jumlah dan peran).
 * Hasil lengkap disimpan di storage/app/non-pengajaran-{smt}-{nip}.json
 */
class LihatNonPengajaran extends Command
{
    protected $signature = 'sister:non-pengajaran
        {smt : Kode semester SISTER, mis. 20252}
        {--nip= : NIP dosen (harus ada di tabel pegawai)}
        {--id-sdm= : id_sdm dosen}';

    protected $description = 'Lihat data mentah BKD non-pengajaran (bimbingan, penguji, PKL, pembimbing akademik, sempro) satu dosen';

    /** id_katgiat dari endpoint /bkd/ajar yang dicari */
    private const KAT_AJAR = [
        110402 => 'Pembimbing utama tesis',
        110406 => 'Pembimbing pendamping tesis',
        110403 => 'Pembimbing skripsi (utama, urutan 1)',
        110407 => 'Pembimbing skripsi (pendamping, urutan 2)',
        110404 => 'Pembimbing TA (utama, urutan 1)',
        110408 => 'Pembimbing TA (pendamping, urutan 2)',
        110300 => 'Pembimbing PKL/magang',
        110501 => 'Ketua penguji (tesis/skripsi/TA, jenis dari kolom jenis)',
        110502 => 'Anggota penguji (tesis/skripsi/TA, jenis dari kolom jenis)',
        110601 => 'Pembimbing akademik',
    ];
    private const KAT_TUNJANG = [141100 => 'Seminar proposal tesis/skripsi'];

    public function handle(SisterClient $sister): int
    {
        $smt = (string) $this->argument('smt');
        if (!SemesterHelper::valid($smt)) {
            $this->error('Format semester harus seperti 20251 (ganjil) atau 20252 (genap).');
            return 1;
        }
        $idSdm = $this->option('id-sdm');
        $nip = $this->option('nip');
        if (!$idSdm && !$nip) {
            $this->error('Isi --nip atau --id-sdm.');
            return 1;
        }
        $p = DB::table('pegawai')->where($idSdm ? 'id_sdm' : 'nip', $idSdm ?: $nip)->first(['nip', 'id_sdm', 'nama_pegawai']);
        if (!$p || !$p->id_sdm) {
            $this->error('Dosen tidak ada di data pegawai atau id_sdm-nya kosong.');
            return 1;
        }
        $idSdm = $p->id_sdm;
        $nip = $p->nip;
        $this->info("Dosen: {$p->nama_pegawai} ($nip), semester " . SemesterHelper::label($smt) . " ($smt)");

        $hasil = ['dosen' => ['nip' => $nip, 'nama' => $p->nama_pegawai], 'semester' => $smt];

        // 1) BKD pengajaran: semua baris dicatat, yang non-pengajaran ditampilkan
        $ajar = $this->ambil(fn () => $sister->get('/bkd/ajar', ['id_sdm' => $idSdm, 'id_smt' => $smt]), '/bkd/ajar');
        $ajar = array_values(array_filter($ajar, fn ($r) => isset(self::KAT_AJAR[$r['id_katgiat'] ?? 0])));
        $hasil['bkd_ajar'] = $ajar;
        $this->bagian('/bkd/ajar (id_katgiat non-pengajaran)', $this->barisBkd($ajar, self::KAT_AJAR));

        // 2) BKD penunjang
        $tunjang = $this->ambil(fn () => $sister->get('/bkd/tunjang', ['id_sdm' => $idSdm, 'id_smt' => $smt]), '/bkd/tunjang');
        $tunjang = array_values(array_filter($tunjang, fn ($r) => isset(self::KAT_TUNJANG[$r['id_katgiat'] ?? 0])
            && $this->sempro([$r['nm_kat'] ?? '', $r['judul_keg'] ?? ''])));
        $hasil['bkd_tunjang'] = $tunjang;
        $this->bagian('/bkd/tunjang (141100, seminar proposal)', $this->barisBkd($tunjang, self::KAT_TUNJANG));

        // 3) bimbingan dan pengujian mahasiswa (sumber PDDIKTI): jumlah mahasiswa dan urutan dosen
        foreach (['bimbingan_mahasiswa' => 'jenis_bimbingan', 'pengujian_mahasiswa' => 'jenis_pengujian'] as $ep => $kolomJenis) {
            $daftar = $this->ambil(fn () => $sister->get("/$ep", ['id_sdm' => $idSdm, 'id_semester' => $smt]), "/$ep");
            $daftar = array_is_list($daftar) ? $daftar : ($daftar['data'] ?? []);
            $ringkas = [];
            foreach ($daftar as $a) {
                $detail = !empty($a['id']) ? $this->ambil(fn () => $sister->get("/$ep/{$a['id']}"), "/$ep/{id}") : [];
                $dosen = $detail['dosen'] ?? $a['dosen'] ?? [];
                $mhs = $detail['mahasiswa'] ?? $a['mahasiswa'] ?? [];
                $ringkas[] = [
                    'judul' => $a['judul'] ?? null,
                    'jenis' => $a[$kolomJenis] ?? null,
                    'program_studi' => $a['program_studi'] ?? null,
                    'semester' => $a['semester'] ?? null,
                    'dosen' => array_map(fn ($d) => ['nama' => $d['nama'] ?? null, 'urutan' => $d['urutan'] ?? null, 'kategori_kegiatan' => $d['kategori_kegiatan'] ?? null], $dosen),
                    'jumlah_mahasiswa' => count($mhs),
                    'peran_mahasiswa' => array_count_values(array_map(fn ($m) => $m['peran'] ?? '-', $mhs)),
                ];
            }
            $hasil[$ep] = $ringkas;
            $this->bagian("/$ep", array_map(fn ($r) => [
                mb_strimwidth((string) $r['judul'], 0, 40, '…'), $r['jenis'], $r['program_studi'],
                implode('; ', array_map(fn ($d) => ($d['urutan'] ?? '?') . '. ' . $d['nama'], $r['dosen'])),
                $r['jumlah_mahasiswa'],
            ], $ringkas), ['Judul', 'Jenis', 'Prodi', 'Dosen (urutan)', 'Mhs']);
        }

        // 4) penunjang lain: daftar (semua halaman) lalu detail untuk yang beririsan dengan semester
        [$awal, $akhir] = $this->rentangSemester($smt);
        $semua = $this->semuaHalaman($sister, '/penunjang_lain', ['id_sdm' => $idSdm]);
        $beririsan = array_values(array_filter($semua, function ($a) use ($awal, $akhir) {
            $mulai = $a['tanggal_mulai'] ?? null;
            $selesai = $a['tanggal_selesai'] ?? null;

            return (!$mulai || $mulai <= $akhir) && (!$selesai || $selesai >= $awal);
        }));
        $penunjang = [];
        foreach ($beririsan as $a) {
            $d = !empty($a['id']) ? $this->ambil(fn () => $sister->get("/penunjang_lain/{$a['id']}"), '/penunjang_lain/{id}') : [];
            if ((string) ($d['id_kategori_kegiatan'] ?? '') !== '141100'
                || !$this->sempro([$d['kategori_kegiatan'] ?? '', $d['jenis_kepanitiaan'] ?? '', $a['nama'] ?? ''])) {
                continue;
            }
            $penunjang[] = [
                'nama' => $a['nama'] ?? null,
                'peran' => $a['peran'] ?? null,
                'tanggal_mulai' => $a['tanggal_mulai'] ?? null,
                'tanggal_selesai' => $a['tanggal_selesai'] ?? null,
                'jenis_kepanitiaan' => $d['jenis_kepanitiaan'] ?? null,
                'tingkat' => $d['tingkat'] ?? null,
                'id_kategori_kegiatan' => $d['id_kategori_kegiatan'] ?? null,
                'kategori_kegiatan' => $d['kategori_kegiatan'] ?? null,
                'jumlah_anggota_dosen' => is_array($d['anggota_dosen'] ?? null) ? count($d['anggota_dosen']) : null,
            ];
        }
        $hasil['penunjang_lain'] = ['total_semua_semester' => count($semua), 'kategori_141100_beririsan_semester' => $penunjang];
        $this->bagian("/penunjang_lain ($awal s.d. $akhir; total semua semester: " . count($semua) . ')', array_map(fn ($r) => [
            $r['id_kategori_kegiatan'] ?? '-', mb_strimwidth((string) $r['kategori_kegiatan'], 0, 30, '…'),
            mb_strimwidth((string) $r['nama'], 0, 38, '…'), $r['jenis_kepanitiaan'], $r['tingkat'], $r['peran'],
            ($r['tanggal_mulai'] ?? '?') . ' - ' . ($r['tanggal_selesai'] ?? '...'),
        ], $penunjang), ['Kode kat.', 'Kategori', 'Nama kegiatan', 'Jenis', 'Tingkat', 'Peran', 'Tanggal']);

        $file = storage_path("app/non-pengajaran-$smt-$nip.json");
        file_put_contents($file, json_encode($hasil, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        $this->info("Data lengkap (tanpa nama/NIM mahasiswa) disimpan di: $file");

        return 0;
    }

    /** Gabungkan semua halaman endpoint berdaftar (per_page 100) sampai habis, maksimal 30 halaman. */
    private function semuaHalaman(SisterClient $sister, string $path, array $query): array
    {
        $semua = [];
        for ($hal = 1; $hal <= 30; $hal++) {
            $r = $this->ambil(fn () => $sister->get($path, $query + ['per_page' => 100, 'page' => $hal]), $path);
            $r = array_is_list($r) ? $r : ($r['data'] ?? []);
            $semua = array_merge($semua, $r);
            if (count($r) < 100) {
                break;
            }
        }

        return $semua;
    }

    /** Ganjil: 1 Agu - 31 Jan; genap: 1 Feb - 31 Jul (sama dengan SemesterHelper). */
    private function rentangSemester(string $smt): array
    {
        $tahun = (int) substr($smt, 0, 4);

        return substr($smt, 4, 1) === '1'
            ? ["$tahun-08-01", ($tahun + 1) . '-01-31']
            : [($tahun + 1) . '-02-01', ($tahun + 1) . '-07-31'];
    }

    private function ambil(callable $fn, string $endpoint): array
    {
        try {
            $r = $fn();

            return is_array($r) ? $r : [];
        } catch (\Throwable $e) {
            $this->warn("$endpoint gagal: " . $e->getMessage());

            return [];
        }
    }

    /** Penanda teks: 141100 juga dipakai kegiatan lain, jadi hanya yang menyebut seminar proposal yang diambil. */
    private function sempro(array $teks): bool
    {
        return (bool) preg_match('/seminar\s+proposal|sempro/i', implode(' ', array_map('strval', $teks)));
    }

    private function barisBkd(array $rows, array $kat): array
    {
        $rows = array_is_list($rows) ? $rows : ($rows['data'] ?? []);
        $out = [];
        foreach ($rows as $r) {
            if (!isset($kat[$r['id_katgiat'] ?? 0])) {
                continue;
            }
            $out[] = [$r['id_katgiat'], $r['nm_kat'] ?? '', mb_strimwidth((string) ($r['judul_keg'] ?? ''), 0, 45, '…'),
                $r['beban_sks'] ?? '', $r['nilai'] ?? '', $r['stat_kegiatan'] ?? ''];
        }

        return $out;
    }

    private function bagian(string $judul, array $baris, array $kepala = ['Kode', 'Kategori', 'Judul kegiatan', 'SKS', 'Nilai', 'Status']): void
    {
        $this->newLine();
        $this->line("<options=bold>$judul</>: " . count($baris) . ' baris');
        if ($baris) {
            $this->table($kepala, $baris);
        }
    }
}