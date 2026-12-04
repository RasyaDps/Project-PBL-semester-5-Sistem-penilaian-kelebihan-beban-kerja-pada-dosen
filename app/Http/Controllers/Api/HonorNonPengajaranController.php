<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\HonorNonPengajaran;
use App\Services\Bkd\LaporanHonor;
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
            ->leftJoin('dosen_tetap as dt', 'dt.nip', '=', 'p.nip')
            ->whereIn('p.id_sdm', $rows->keys())
            ->get($this->kolomPegawai(['p.nip', 'p.id_sdm', 'p.nama_pegawai']))
            ->keyBy('id_sdm');
        $verifikasi = DB::table('verifikasi_honor_non_pengajaran')->where('id_smt', $smt)->pluck('status', 'id_sdm');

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
                'jurusan' => $p->program_studi ?? null,
                'pendidikan' => $tab[HonorNonPengajaran::TAB_PENDIDIKAN],
                'penunjang' => $tab[HonorNonPengajaran::TAB_PENUNJANG],
                'statusVerifikasi' => LaporanHonor::labelVerifikasi($verifikasi->get($idSdm)),
            ];
        }
        usort($data, fn ($a, $b) => strcmp($a['nama'], $b['nama']));

        $jurusanOpsi = DB::table('dosen_tetap')->whereNotNull('program_studi')->where('program_studi', '!=', '')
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
        $p = DB::table('pegawai as p')->leftJoin('dosen_tetap as dt', 'dt.nip', '=', 'p.nip')
            ->where('p.id_sdm', $idSdm)->first($this->kolomPegawai(['p.nip', 'p.nama_pegawai']));
        $v = DB::table('verifikasi_honor_non_pengajaran')->where('id_sdm', $idSdm)->where('id_smt', $smt)->first();
        $pph = (float) config('sister.honor.pph_persen', 12);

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
            'verifikasi' => [
                'status' => $v->status ?? 'belum',
                'label' => LaporanHonor::labelVerifikasi($v->status ?? null),
                'catatan' => $v->catatan ?? null,
                'pada' => $v->diverifikasi_pada ?? null,
            ],
            'grup' => $grup,
        ]]);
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
        ];
    }

    /** Kolom jabatan/golongan/prodi: dosen_tetap diutamakan, jika kosong pakai data pegawai hasil tarikan Academia. */
    private function kolomPegawai(array $dasar): array
    {
        if (\Illuminate\Support\Facades\Schema::hasColumn('pegawai', 'program_studi')) {
            return array_merge($dasar, [
                DB::raw('COALESCE(dt.jabatan_fungsional, p.jabatan_fungsional) as jabatan_fungsional'),
                DB::raw('COALESCE(dt.golongan, p.golongan) as golongan'),
                DB::raw('COALESCE(dt.program_studi, p.program_studi) as program_studi'),
            ]);
        }

        return array_merge($dasar, ['dt.jabatan_fungsional', 'dt.golongan', 'dt.program_studi']);
    }
}