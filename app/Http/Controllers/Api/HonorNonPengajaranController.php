<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\HonorNonPengajaran;
use App\Services\Bkd\LaporanHonor;
use App\Services\Bkd\PajakHonor;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Data untuk halaman Honor Non-Pengajaran dan Penunjang (Pimpinan). Hanya membaca kegiatan_non_pengajaran
 * hasil sinkronisasi tahap 2. Total honor hanya menjumlah baris berstatus 'dibayar'.
 */
class HonorNonPengajaranController extends Controller
{
    /** GET /api/honor-non-pengajaran?smt=&jurusan=&q= */
    public function index(Request $request): JsonResponse
    {
        $smt = (string) $request->query('smt', SemesterHelper::terkini());
        if (!SemesterHelper::valid($smt)) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }
        $jurusan = trim((string) $request->query('jurusan', ''));
        $q = mb_strtolower(trim((string) $request->query('q', '')));
        $pph = (float) config('sister.honor.pph_persen', 12);

        $rows = DB::table('kegiatan_non_pengajaran')->where('id_smt', $smt)->get()->groupBy('id_sdm');
        $pegawai = DB::table('pegawai as p')
            ->whereIn('p.id_sdm', $rows->keys())
            ->get($this->kolomPegawai(['p.nip', 'p.id_sdm', 'p.nama_pegawai']))
            ->keyBy('id_sdm');
        $verifikasi = DB::table('verifikasi_honor_non_pengajaran')->where('id_smt', $smt)->get(['id_sdm', 'kategori', 'status'])
            ->groupBy('id_sdm')->map(fn ($g) => $g->pluck('status', 'kategori'));

        $data = [];
        foreach ($rows as $idSdm => $baris) {
            $p = $pegawai->get($idSdm);
            $nama = $p->nama_pegawai ?? ($baris->first()->nama_dosen ?: $idSdm);
            if ($jurusan !== '' && ($p->program_studi ?? null) !== $jurusan) {
                continue; // filter opsional; frontend memfilter sendiri lewat FilterJurusan
            }
            if ($q !== '' && !str_contains(mb_strtolower($nama), $q) && !str_contains((string) ($p->nip ?? ''), $q)) {
                continue;
            }
            $tab = [HonorNonPengajaran::TAB_PENDIDIKAN => ['kegiatan' => [], 'bruto' => 0],
                HonorNonPengajaran::TAB_PENUNJANG => ['kegiatan' => [], 'bruto' => 0]];
            foreach ($baris as $r) {
                $jenis = HonorNonPengajaran::jenisKegiatan((array) $r);
                if ($jenis === null) {
                    continue;
                }
                $t = HonorNonPengajaran::tab($jenis);
                if (!in_array($jenis, $tab[$t]['kegiatan'], true)) {
                    $tab[$t]['kegiatan'][] = $jenis;
                }
                if ($r->status_honor === 'dibayar') {
                    $tab[$t]['bruto'] += (int) $r->honor;
                }
            }
            $data[] = [
                'idSdm' => $idSdm,
                'nip' => $p->nip ?? null,
                'nama' => $nama,
                'jabatan' => $p->jabatan_fungsional ?? null,
                'golongan' => $p->golongan ?? null,
                'pphPersen' => PajakHonor::persen(PajakHonor::golonganDosen((string) $idSdm, $smt, $p->nip ?? null), $pph),
                'jurusan' => $p->program_studi ?? null,
                'pendidikan' => $tab[HonorNonPengajaran::TAB_PENDIDIKAN],
                'penunjang' => $tab[HonorNonPengajaran::TAB_PENUNJANG],
                'statusVerifikasiPendidikan' => LaporanHonor::labelVerifikasi($verifikasi->get($idSdm)['pendidikan'] ?? null),
                'statusVerifikasiPenunjang' => LaporanHonor::labelVerifikasi($verifikasi->get($idSdm)['penunjang'] ?? null),
                // gabungan (kompatibilitas): Ditolak bila salah satu ditolak; Terverifikasi bila semua kategori yang berdata sudah
                'statusVerifikasi' => LaporanHonor::labelVerifikasi($this->gabungan(
                    $verifikasi->get($idSdm) ?? collect(),
                    [$tab[HonorNonPengajaran::TAB_PENDIDIKAN]['kegiatan'] ? 'pendidikan' : null,
                     $tab[HonorNonPengajaran::TAB_PENUNJANG]['kegiatan'] ? 'penunjang' : null]
                )),
            ];
        }
        usort($data, fn ($a, $b) => strcmp($a['nama'], $b['nama']));

        $jurusanOpsi = DB::table('pegawai')->whereNotNull('program_studi')->where('program_studi', '!=', '')
            ->distinct()->orderBy('program_studi')->pluck('program_studi');

        return response()->json(['data' => $data, 'jurusan' => $jurusanOpsi, 'pphPersen' => $pph,
            'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)]]);
    }

    /**
     * GET /api/honor-non-pengajaran-saya?smt= : rincian non-pengajaran dosen yang SEDANG LOGIN.
     * Dosen dicari dari NIP akun; request tidak menerima id dosen.
     */
    public function saya(Request $request): JsonResponse
    {
        $akun = $request->user('akun');
        if (!$akun) {
            return response()->json(['message' => 'Sesi habis. Silakan login ulang.'], 401);
        }
        $idSdm = DB::table('pegawai')->where('nip', $akun->nip)->value('id_sdm');
        if (!$idSdm) {
            return response()->json(['message' => 'Akun Anda belum terhubung ke id_sdm di data pegawai.'], 404);
        }

        return $this->show($request, (string) $idSdm);
    }

    /** GET /api/honor-non-pengajaran/{idSdm}?smt= : rincian per jenis kegiatan */
    public function show(Request $request, string $idSdm): JsonResponse
    {
        $smt = (string) $request->query('smt', SemesterHelper::terkini());
        if (!SemesterHelper::valid($smt)) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }
        $rows = DB::table('kegiatan_non_pengajaran')->where('id_sdm', $idSdm)->where('id_smt', $smt)->orderBy('id')->get();
        if ($rows->isEmpty()) {
            return response()->json(['message' => 'Belum ada data non-pengajaran untuk dosen dan periode ini. Jalankan sinkronisasi.'], 404);
        }
        $p = DB::table('pegawai as p')
            ->where('p.id_sdm', $idSdm)->first($this->kolomPegawai(['p.nip', 'p.nama_pegawai']));
        $vBaris = DB::table('verifikasi_honor_non_pengajaran')->where('id_sdm', $idSdm)->where('id_smt', $smt)->get()->keyBy('kategori');
        $kat = fn (string $k) => [
            'status' => $vBaris->get($k)->status ?? 'belum',
            'label' => LaporanHonor::labelVerifikasi($vBaris->get($k)->status ?? null),
            'catatan' => $vBaris->get($k)->catatan ?? null,
            'pada' => $vBaris->get($k)->diverifikasi_pada ?? null,
        ];
        $adaTab = ['pendidikan' => false, 'penunjang' => false];
        foreach ($rows as $r) {
            $tabR = HonorNonPengajaran::tab(HonorNonPengajaran::jenisKegiatan((array) $r));
            $adaTab[$tabR === HonorNonPengajaran::TAB_PENUNJANG ? 'penunjang' : 'pendidikan'] = true;
        }
        $statusGabungan = $this->gabungan(
            $vBaris->map(fn ($b) => $b->status),
            array_keys(array_filter($adaTab))
        );
        $pph = PajakHonor::persen(PajakHonor::golonganDosen($idSdm, $smt, $p->nip ?? null)); // PPh 21 menurut golongan dosen

        $grup = [];
        foreach ($rows as $r) {
            $jenis = HonorNonPengajaran::jenisKegiatan((array) $r) ?? ($r->kategori ?: 'Lainnya');
            $grup[$jenis]['jenis'] = $jenis;
            $grup[$jenis]['tab'] = HonorNonPengajaran::tab($jenis);
            $grup[$jenis]['baris'][] = $this->baris($r);
        }
        $grup = array_map(function ($g) {
            $dibayar = array_filter($g['baris'], fn ($b) => $b['statusHonor'] === 'dibayar');
            $g['totalMahasiswa'] = array_sum(array_map(fn ($b) => $b['jumlahMahasiswa'], $g['baris']));
            $g['totalSubtotal'] = array_sum(array_map(fn ($b) => $b['subtotal'], $dibayar));

            return $g;
        }, array_values($grup));

        return response()->json(['data' => [
            'idSdm' => $idSdm,
            'nip' => $p->nip ?? null,
            'nama' => $p->nama_pegawai ?? $rows->first()->nama_dosen,
            'jabatan' => $p->jabatan_fungsional ?? null,
            'golongan' => $p->golongan ?? null,
            'jurusan' => $p->program_studi ?? null,
            'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)],
            'pphPersen' => $pph,
            'simpulanBkd' => $this->simpulanBkd($idSdm, $smt),
            // per kategori: tiap tab punya status, catatan, dan waktu verifikasi sendiri
            'verifikasiKategori' => ['pendidikan' => $kat('pendidikan'), 'penunjang' => $kat('penunjang')],
            // gabungan (kompatibilitas halaman lama)
            'verifikasi' => [
                'status' => $statusGabungan,
                'label' => LaporanHonor::labelVerifikasi($statusGabungan),
                'catatan' => ($vBaris->get('pendidikan')->catatan ?? null) ?: ($vBaris->get('penunjang')->catatan ?? null),
                'pada' => $vBaris->get('pendidikan')->diverifikasi_pada ?? ($vBaris->get('penunjang')->diverifikasi_pada ?? null),
            ],
            'grup' => $grup,
        ]]);
    }

    /**
     * Status gabungan dari status per kategori: ditolak bila salah satu ditolak; terverifikasi bila semua kategori
     * yang punya data sudah terverifikasi; selain itu belum.
     * @param \Illuminate\Support\Collection $status kategori => status
     * @param array<int,string|null> $kategoriBerdata
     */
    private function gabungan($status, array $kategoriBerdata): string
    {
        $kategoriBerdata = array_values(array_filter($kategoriBerdata));
        $daftar = array_map(fn ($k) => $status[$k] ?? 'belum', $kategoriBerdata);
        if (in_array('ditolak', $daftar, true)) {
            return 'ditolak';
        }
        if ($daftar && count(array_filter($daftar, fn ($s) => $s === 'terverifikasi')) === count($daftar)) {
            return 'terverifikasi';
        }

        return 'belum';
    }

    private function baris(object $r): array
    {
        $mahasiswa = $r->mahasiswa ? (json_decode($r->mahasiswa, true) ?: []) : [];
        $judulBkd = mb_strtoupper(preg_replace('/\s+/', ' ', (string) $r->judul));
        // satu baris BKD = satu mahasiswa: namanya dicari di judul_keg; kelas bimbingan akademik: jumlah mahasiswa
        $nama = null;
        foreach ($mahasiswa as $m) {
            $n = mb_strtoupper(trim((string) ($m['nama'] ?? '')));
            if ($n !== '' && str_contains($judulBkd, $n)) {
                $nama = $m['nama'];
                break;
            }
        }
        // judul BKD sering tidak memuat nama (mis. PKL/Magang: judul proyek). Bila baris sudah dipasangkan ke aktivitas
        // bimbingan, pakai nama mahasiswa dari aktivitas itu (nama sama dihitung sekali).
        if ($nama === null && $r->id_katgiat !== '110601' && $r->cara_cocok && $mahasiswa) {
            $unik = [];
            foreach ($mahasiswa as $m) {
                $n = trim((string) ($m['nama'] ?? ''));
                if ($n !== '') {
                    $unik[mb_strtoupper($n)] = $n;
                }
            }
            $nama = $unik ? implode('; ', array_values($unik)) : null;
        }
        $jumlah = $r->id_katgiat === '110601' ? max(1, (int) $r->jumlah_mahasiswa) : 1;
        if ($nama === null && $r->id_katgiat === '110601' && $r->jumlah_mahasiswa) {
            $nama = $r->jumlah_mahasiswa . ' mahasiswa (satu kelas)';
        }

        $tarif = match ($r->status_honor) {
            'dibayar' => 'Rp ' . number_format((int) $r->tarif, 0, ',', '.')
                . ($r->id_katgiat === '110601'
                    ? ' x ' . (int) $r->jumlah_dibayar . ' mhs'
                    : ((int) $r->persen_tarif !== 100 ? ' x ' . (int) $r->persen_tarif . '%' : '')),
            'bkd' => 'Masuk BKD (tidak dibayar)',
            'bukan_tetap' => 'Sesuai kontrak',
            default => 'Perlu dicek',
        };

        return [
            'keterangan' => $this->keterangan($r),
            'judul' => $r->judul_aktivitas ?: $r->judul,
            'mahasiswa' => $nama,
            'jumlahMahasiswa' => $jumlah,
            'sks' => $r->sks !== null ? (float) $r->sks : null,
            'status' => $r->status_kegiatan,
            'tarif' => $tarif,
            'subtotal' => (int) ($r->honor ?? 0),
            'statusHonor' => $r->status_honor,
            'catatan' => $r->catatan_honor,
            'urutanDosen' => $r->urutan_dosen,
            // peran dosen (kategori_dosen dari SISTER): hanya untuk pembimbing tesis/skripsi/TA dan penguji
            'kategoriDosen' => in_array((string) $r->id_katgiat, ['110501', '110502', '110402', '110406', '110403', '110407', '110404', '110408'], true)
                ? ($r->kategori_dosen ?: null) : null,
        ];
    }

    /** Keterangan per baris: alasan status/tarif, dan untuk pembimbing skripsi/TA yang berpasangan, pembagian 60/40 dan nama pembimbing lainnya. */
    private function keterangan(object $r): ?string
    {
        $bagian = [];
        if ($r->catatan_honor) {
            $bagian[] = trim($r->catatan_honor);
        }
        $kodeSkripsi = ['110403', '110404', '110407', '110408'];
        if (in_array((string) $r->id_katgiat, $kodeSkripsi, true) && $r->status_honor === 'dibayar' && (int) $r->jumlah_dosen > 1) {
            $peran = in_array((string) $r->id_katgiat, ['110403', '110404'], true) ? 'pembimbing 1 (utama)' : 'pembimbing 2 (pendamping)';
            $bagian[] = 'Dibimbing ' . (int) $r->jumlah_dosen . ' dosen: ' . $peran . ' mendapat ' . (int) $r->persen_tarif . '% dari tarif (SBM).';
        }
        if (in_array((string) $r->id_katgiat, ['110403', '110404', '110407', '110408', '110402', '110406'], true) && (int) $r->jumlah_dosen > 1) {
            $lain = [];
            foreach ((json_decode((string) $r->dosen, true) ?: []) as $d) {
                if ((string) ($d['id_sdm'] ?? '') !== (string) $r->id_sdm && !empty($d['nama'])) {
                    $lain[] = $d['nama'] . (!empty($d['kategori_kegiatan']) ? ' (' . $d['kategori_kegiatan'] . ')' : '');
                }
            }
            if ($lain) {
                $bagian[] = 'Bersama: ' . implode('; ', $lain) . '.';
            }
        }
        if ((string) $r->id_katgiat === '110502') {
            $bagian[] = 'Anggota penguji: tarif sama dengan ketua penguji.';
        } elseif ((string) $r->id_katgiat === '110501') {
            $bagian[] = 'Ketua penguji: tarif sama dengan anggota penguji.';
        }

        return $bagian ? implode(' ', $bagian) : null;
    }

    /** Kolom jabatan/golongan/prodi diambil dari tabel pegawai (hasil tarikan Academia). */
    private function kolomPegawai(array $dasar): array
    {
        return array_merge($dasar, ['p.jabatan_fungsional', 'p.golongan', 'p.program_studi']);
    }

    /** Simpulan asesor BKD SISTER (dari bkd_laporan_sister) untuk badge di header detail. */
    private function simpulanBkd(string $idSdm, string $smt): array
    {
        try {
            $l = DB::table('bkd_laporan_sister')->where('id_sdm', $idSdm)->where('id_smt', $smt)->first();
        } catch (\Throwable $e) {
            $l = null;
        }
        if (!$l) {
            return ['kode' => 'belum', 'label' => 'Belum ditarik'];
        }
        if (!$l->ada_laporan) {
            return ['kode' => 'tidak_ada', 'label' => 'Laporan tidak ada'];
        }
        $k = strtoupper(trim((string) $l->simpulan_asesor));

        return $k === 'M'
            ? ['kode' => 'm', 'label' => 'M']
            : ['kode' => 'bukan_m', 'label' => $k !== '' ? $k : 'Kosong'];
    }
}