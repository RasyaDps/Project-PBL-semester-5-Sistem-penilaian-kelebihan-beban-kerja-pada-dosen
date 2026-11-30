<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\HonorKelasService;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Distribusi SKS untuk role Dosen: HANYA data dosen yang sedang login (dicari dari NIP akun ke pegawai.id_sdm).
 * Tidak menerima id_sdm atau nip dari request, jadi dosen tidak bisa melihat data dosen lain.
 */
class DistribusiSksController extends Controller
{
    /** GET /api/distribusi-sks?smt= */
    public function index(Request $request): JsonResponse
    {
        $akun = $request->user('akun');
        if (!$akun) {
            return response()->json(['message' => 'Sesi habis. Silakan login ulang.'], 401);
        }
        $smt = (string) $request->query('smt', SemesterHelper::terkini());
        if (!SemesterHelper::valid($smt)) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }

        $p = DB::table('pegawai')->where('nip', $akun->nip)->first(['nip', 'id_sdm', 'nama_pegawai']);
        if (!$p || !$p->id_sdm) {
            return response()->json(['message' => 'Akun Anda belum terhubung ke id_sdm di data pegawai.'], 404);
        }

        [$kel, $wajib, $maks] = HonorKelasService::kelompok($p->id_sdm, $p->nip, $smt);
        $rows = DB::table('distribusi_sks')->where('id_sdm', $p->id_sdm)->where('id_tahun_akademik', $smt)
            ->orderBy('nama_jurusan')->orderBy('nama_program_studi')->orderBy('nama_matkul')->orderBy('nama_kelas')->get();

        $baris = $rows->map(function ($r) {
            $wm = (float) $r->wm;
            $p100 = (float) $r->kelebihan_sks_100;
            $p50 = (float) $r->kelebihan_sks_50;
            $none = (float) $r->kelebihan_tidak_dibayar;
            $jumlah = $r->jumlah_dosen;

            return [
                'jurusan' => $r->nama_jurusan,
                'prodi' => $r->nama_program_studi,
                'jenis' => $r->nama_jenis_kelas,
                'kelas' => $r->nama_kelas,
                'mk' => $r->nama_matkul,
                'sks' => $r->sks !== null ? (float) $r->sks : null,
                // Academia kadang mengirim metode null: tampilkan "-" bila memang tidak ada
                'metode' => $r->metode_pengajaran ?: null,
                'dosen' => $jumlah,
                'sksDosen' => $wm + $p100 + $p50 + $none,
                'wajib' => $wm,
                'p100' => $p100,
                'p50' => $p50,
                'none' => $none,
            ];
        })->values();

        return response()->json(['data' => [
            'nip' => $p->nip,
            'nama' => $p->nama_pegawai,
            'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)],
            'kelompok' => $kel,
            'sksWajib' => $wajib,
            'sksMaks' => $maks,
            'baris' => $baris,
            'total' => [
                'wajib' => $baris->sum('wajib'), 'p100' => $baris->sum('p100'),
                'p50' => $baris->sum('p50'), 'none' => $baris->sum('none'), 'sksDosen' => $baris->sum('sksDosen'),
            ],
        ]]);
    }
}