<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\HonorKelasService;
use App\Services\AcademiaClient;
use App\Services\Bkd\NonPengajaranService;
use App\Services\DistribusiSksService;
use App\Services\HonorMingguanService;
use App\Services\SisterClient;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Sinkronisasi BKD dari SISTER yang dipicu dari web (Dashboard Super Admin).
 * Satu permintaan = satu dosen, supaya halaman bisa menampilkan progres dan tidak kena batas waktu.
 */
class SinkronController extends Controller
{
    /** GET /api/semester : periode dari 2021 Ganjil sampai semester terkini, terbaru dulu */
    public function semester(): JsonResponse
    {
        return response()->json(['data' => SemesterHelper::daftar((string) config('sister.honor.semester_awal', '20211'))]);
    }

    /**
     * GET /api/sinkron/dosen : semua pegawai yang punya id_sdm (dosen tetap, part-time, dan lainnya).
     * Honor tetap hanya dihitung untuk dosen tetap; yang lain hanya ditarik data BKD-nya.
     */
    public function dosen(): JsonResponse
    {
        $rows = DB::table('pegawai as p')
            ->whereNotNull('p.id_sdm')->where('p.id_sdm', '!=', '')
            // pegawai hasil tarikan Academia ikut tendik: hanya dosen (tetap/part-time/pendidik) yang disinkronkan
            ->where(function ($q) {
                $q->whereNotNull('p.tipe_dosen')
                    ->orWhereIn(DB::raw('LOWER(p.jenis_sdm)'), ['dosen', 'pendidik'])
                    ->orWhereNull('p.jenis_sdm');
            })
            ->orderBy('p.nama_pegawai')
            ->get(['p.nip', 'p.id_sdm', 'p.nama_pegawai', 'p.tipe_dosen', 'p.kelompok_dosen']);

        return response()->json([
            'data' => $rows->map(fn ($r) => [
                'nip' => $r->nip,
                'idSdm' => $r->id_sdm,
                'nama' => $r->nama_pegawai,
                'jenis' => $r->tipe_dosen,
                'kelompok' => $r->kelompok_dosen,
            ])->values(),
            'tanpaIdSdm' => DB::table('pegawai')->where(fn ($q) => $q->whereNull('id_sdm')->orWhere('id_sdm', ''))->count(),
        ]);
    }

    /** GET /api/sinkron/riwayat?sumber=sister|academia : 50 sinkronisasi terakhir (semua sumber bila sumber kosong) */
    public function riwayat(Request $request): JsonResponse
    {
        $sumber = (string) $request->query('sumber', '');
        $rows = DB::table('sinkron_log')->when(in_array($sumber, ['sister', 'academia'], true), fn ($q) => $q->where('sumber', $sumber))
            ->orderByDesc('id')->limit(50)->get();

        return response()->json(['data' => $rows->map(fn ($r) => [
            'id' => $r->id,
            'periode' => SemesterHelper::label($r->id_smt),
            'kodePeriode' => $r->id_smt,
            'status' => $r->status,
            'total' => $r->total,
            'berhasil' => $r->berhasil,
            'kosong' => $r->kosong,
            'dilewati' => $r->dilewati,
            'gagal' => $r->gagal,
            'pesan' => $r->pesan,
            'sumber' => $r->sumber ?? 'sister',
            'waktu' => $r->created_at,
        ])->values()]);
    }

    /** POST /api/sinkron/riwayat : dipanggil halaman setelah satu putaran sinkronisasi selesai */
    public function catat(Request $request): JsonResponse
    {
        $d = $request->validate([
            'smt' => 'required|string',
            'status' => 'required|in:berhasil,sebagian,gagal,dibatalkan',
            'total' => 'required|integer|min:0',
            'berhasil' => 'required|integer|min:0',
            'kosong' => 'required|integer|min:0',
            'dilewati' => 'required|integer|min:0',
            'gagal' => 'required|integer|min:0',
            'pesan' => 'nullable|string|max:2000',
            'sumber' => 'nullable|in:sister,academia',
        ]);
        if (!SemesterHelper::valid($d['smt'])) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }
        $id = DB::table('sinkron_log')->insertGetId([
            'id_smt' => $d['smt'], 'status' => $d['status'], 'total' => $d['total'], 'berhasil' => $d['berhasil'],
            'kosong' => $d['kosong'], 'dilewati' => $d['dilewati'], 'gagal' => $d['gagal'], 'pesan' => $d['pesan'] ?? null,
            'sumber' => $d['sumber'] ?? 'sister',
            'created_at' => now(), 'updated_at' => now(),
        ]);

        return response()->json(['message' => 'Riwayat dicatat.', 'id' => $id], 201);
    }

    /** POST /api/sinkron/proses {smt, nip} */
    public function proses(Request $request, SisterClient $sister): JsonResponse
    {
        $d = $request->validate(['smt' => 'required|string', 'nip' => 'required|string']);
        if (!SemesterHelper::valid($d['smt']) || strcmp($d['smt'], (string) config('sister.honor.semester_awal', '20211')) < 0
            || strcmp($d['smt'], SemesterHelper::terkini()) > 0) {
            return response()->json(['message' => 'Periode tidak valid.', 'errors' => ['smt' => ['Periode tidak valid.']]], 422);
        }

        $pegawai = DB::table('pegawai')->where('nip', $d['nip'])->first(['nip', 'id_sdm', 'nama_pegawai']);
        if (!$pegawai) {
            return response()->json(['message' => 'Pegawai tidak ditemukan.'], 404);
        }
        if (!$pegawai->id_sdm) {
            return response()->json(['data' => ['status' => 'dilewati', 'pesan' => ['id_sdm kosong di data pegawai'],
                'nip' => $pegawai->nip, 'nama' => $pegawai->nama_pegawai]]);
        }

        @set_time_limit(180);
        $hasil = (new HonorKelasService($sister))->proses($pegawai->id_sdm, $d['smt'], $pegawai->nip, $pegawai->nama_pegawai);

        return response()->json(['data' => [
            'status' => $hasil['status'],            // ok | kosong | gagal
            'pesan' => $hasil['pesan'],
            'nip' => $pegawai->nip,
            'nama' => $pegawai->nama_pegawai,
            'kelompok' => $hasil['kelompok'],
            'kelas' => $hasil['kelas'],
            'honor' => $hasil['honor'],
        ]]);
    }

    /** POST /api/sinkron/proses-non-pengajaran {smt, nip} : tahap kedua sinkronisasi (non-pengajaran dan penunjang) */
    public function prosesNonPengajaran(Request $request, SisterClient $sister): JsonResponse
    {
        $d = $request->validate(['smt' => 'required|string', 'nip' => 'required|string']);
        if (!SemesterHelper::valid($d['smt']) || strcmp($d['smt'], (string) config('sister.honor.semester_awal', '20211')) < 0
            || strcmp($d['smt'], SemesterHelper::terkini()) > 0) {
            return response()->json(['message' => 'Periode tidak valid.', 'errors' => ['smt' => ['Periode tidak valid.']]], 422);
        }
        $pegawai = DB::table('pegawai')->where('nip', $d['nip'])->first(['nip', 'id_sdm', 'nama_pegawai']);
        if (!$pegawai) {
            return response()->json(['message' => 'Pegawai tidak ditemukan.'], 404);
        }
        if (!$pegawai->id_sdm) {
            return response()->json(['data' => ['status' => 'dilewati', 'pesan' => ['id_sdm kosong di data pegawai'],
                'nip' => $pegawai->nip, 'nama' => $pegawai->nama_pegawai]]);
        }

        @set_time_limit(180);
        $hasil = (new NonPengajaranService($sister))->proses($pegawai->id_sdm, $d['smt'], $pegawai->nip, $pegawai->nama_pegawai);

        return response()->json(['data' => [
            'status' => $hasil['status'], 'pesan' => $hasil['pesan'], 'jumlah' => $hasil['jumlah'],
            'nip' => $pegawai->nip, 'nama' => $pegawai->nama_pegawai,
        ]]);
    }

    /** POST /api/sinkron/proses-academia {smt, nip} : distribusi SKS satu dosen dari Academia */
    public function prosesAcademia(Request $request, AcademiaClient $academia, SisterClient $sister): JsonResponse
    {
        $d = $request->validate(['smt' => 'required|string', 'nip' => 'required|string']);
        if (!SemesterHelper::valid($d['smt']) || strcmp($d['smt'], (string) config('sister.honor.semester_awal', '20211')) < 0
            || strcmp($d['smt'], SemesterHelper::terkini()) > 0) {
            return response()->json(['message' => 'Periode tidak valid.', 'errors' => ['smt' => ['Periode tidak valid.']]], 422);
        }
        $pegawai = DB::table('pegawai')->where('nip', $d['nip'])->first(['nip', 'id_sdm', 'nama_pegawai']);
        if (!$pegawai) {
            return response()->json(['message' => 'Pegawai tidak ditemukan.'], 404);
        }
        if (!$pegawai->id_sdm) {
            return response()->json(['data' => ['status' => 'dilewati', 'pesan' => ['id_sdm kosong di data pegawai'],
                'nip' => $pegawai->nip, 'nama' => $pegawai->nama_pegawai]]);
        }

        @set_time_limit(180);
        $hasil = (new DistribusiSksService($academia))->proses($pegawai->id_sdm, $d['smt'], $pegawai->nip);
        $pesan = $hasil['pesan'];
        $sesi = 0;
        // pembanding: BKD akhir SISTER (simpulan asesor + status per mata kuliah). Gagal tidak membatalkan sinkronisasi.
        if ($hasil['status'] === 'ok' && config('honor.banding_sister', true)) {
            $b = (new \App\Services\Bkd\BkdSisterService($sister))->proses($pegawai->id_sdm, $d['smt']);
            $pesan = array_merge($pesan, $b['pesan']);
        }
        // tahap lanjutan: kelas kuliah + jadwal pertemuan (dasar honor per minggu)
        if ($hasil['status'] === 'ok') {
            $m = (new HonorMingguanService($academia))->proses($pegawai->id_sdm, $d['smt'], $pegawai->nip);
            $pesan = array_merge($pesan, $m['pesan']);
            $sesi = $m['sesi'];
            if ($m['status'] === 'gagal') {
                $hasil['status'] = 'gagal';
            }
            // sudah terverifikasi tetapi honor berubah setelah tarik ulang: kembalikan ke "belum"
            if ($m['status'] === 'ok' && ($catatanV = \App\Services\Bkd\VerifikasiHonor::periksaUlang('pengajaran', $pegawai->id_sdm, $d['smt']))) {
                $pesan[] = $catatanV;
            }
        }

        return response()->json(['data' => [
            'status' => $hasil['status'], 'pesan' => $pesan, 'jumlah' => $hasil['jumlah'], 'sesi' => $sesi,
            'nip' => $pegawai->nip, 'nama' => $pegawai->nama_pegawai,
        ]]);
    }
}