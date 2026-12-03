<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\HonorMingguanService;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Honor pengajaran per minggu (sumber Academia).
 *   GET /api/honor-mingguan?smt=&q=      ringkasan per dosen
 *   GET /api/honor-mingguan/{idSdm}?smt=  daftar minggu + rincian kelas tiap minggu
 *   GET /api/honor-mingguan-saya?smt=     sama, untuk dosen yang sedang login
 */
class HonorMingguanController extends Controller
{
    private function smt(Request $request): ?string
    {
        $smt = (string) $request->query('smt', SemesterHelper::terkini());

        return SemesterHelper::valid($smt) ? $smt : null;
    }

    public function index(Request $request): JsonResponse
    {
        if (!($smt = $this->smt($request))) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }
        $q = mb_strtolower(trim((string) $request->query('q', '')));
        $pph = (float) config('sister.honor.pph_persen', 12);
        $mulai = HonorMingguanService::tanggalMulai($smt);

        $data = [];
        foreach (DB::table('distribusi_sks')->where('id_tahun_akademik', $smt)->get(['id_sdm'])->pluck('id_sdm')->unique() as $idSdm) {
            $r = HonorMingguanService::rekap((string) $idSdm, $smt, $pph, $mulai);
            if (!$r || ($q !== '' && !str_contains(mb_strtolower($r['nama']), $q) && !str_contains((string) $r['nip'], $q))) {
                continue;
            }
            unset($r['minggu']);
            $data[] = $r;
        }
        usort($data, fn ($a, $b) => strcmp($a['nama'], $b['nama']));

        return response()->json(['data' => $data, 'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)], 'pphPersen' => $pph]);
    }

    public function show(Request $request, string $idSdm): JsonResponse
    {
        if (!($smt = $this->smt($request))) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }
        $r = HonorMingguanService::rekap($idSdm, $smt, (float) config('sister.honor.pph_persen', 12));
        if (!$r) {
            return response()->json(['message' => 'Belum ada distribusi SKS untuk dosen dan periode ini. Jalankan sinkronisasi Academia.'], 404);
        }

        return response()->json(['data' => $r + ['semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)]]]);
    }

    /** Dosen dicari dari NIP akun yang login; request tidak menerima id dosen. */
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
}