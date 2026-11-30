<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\HonorKelasService;
use App\Services\Bkd\LaporanHonor;
use App\Services\Bkd\PenghitungHonor;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Data untuk layar BKD / honor. Hanya membaca kelas_bkd hasil sinkronisasi.
 */
class HonorController extends Controller
{
    /** GET /api/honor?smt=&q= : ringkasan per dosen pada satu semester */
    public function index(Request $request): JsonResponse
    {
        $smt = (string) $request->query('smt', SemesterHelper::terkini());
        if (!SemesterHelper::valid($smt)) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }
        $q = mb_strtolower(trim((string) $request->query('q', '')));
        $pph = (float) config('sister.honor.pph_persen', 12);

        $kelas = DB::table('kelas_bkd')->where('id_smt', $smt)->orderBy('mata_kuliah')->orderBy('kelas')->get()->groupBy('id_sdm');
        $pegawai = DB::table('pegawai as p')
            ->leftJoin('dosen_tetap as dt', 'dt.nip', '=', 'p.nip')
            ->leftJoin('dosen_partime as dp', 'dp.nip', '=', 'p.nip')
            ->whereIn('p.id_sdm', $kelas->keys())
            ->get(['p.nip', 'p.id_sdm', 'p.nama_pegawai', 'dt.nip as tetap', 'dp.nip as partime', 'dt.kelompok_dosen'])
            ->keyBy('id_sdm');
        $verifikasi = DB::table('verifikasi_honor')->where('id_smt', $smt)->pluck('status', 'id_sdm');

        $data = [];
        foreach ($kelas as $idSdm => $rows) {
            $p = $pegawai->get($idSdm);
            $nama = $p->nama_pegawai ?? ($rows->first()->nama_sdm ?: $idSdm);
            if ($q !== '' && !str_contains(mb_strtolower($nama), $q) && !str_contains((string) ($p->nip ?? ''), $q)) {
                continue;
            }
            $baris = $rows->map(fn ($r) => LaporanHonor::kelas($r))->all();
            $ring = LaporanHonor::ringkasan($baris, $pph);
            $kel = $p->kelompok_dosen ?? null;
            $data[] = [
                'nip' => $p->nip ?? null,
                'idSdm' => $idSdm,
                'nama' => $nama,
                'jenis' => !$p ? null : ($p->tetap ? 'tetap' : ($p->partime ? 'partime' : null)),
                'kelompok' => $kel,
                'sksWajib' => PenghitungHonor::SKS_KELOMPOK[$kel][0] ?? null,
                'sksMaks' => PenghitungHonor::SKS_KELOMPOK[$kel][1] ?? null,
                'jumlahKelas' => count($baris),
                'catatanHonor' => $rows->pluck('catatan_honor')->filter()->first(),
                'statusVerifikasi' => LaporanHonor::labelVerifikasi($verifikasi->get($idSdm)),
            ] + $ring;
        }
        usort($data, fn ($a, $b) => strcmp($a['nama'], $b['nama']));

        return response()->json(['data' => $data, 'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)],
            'pphPersen' => $pph, 'kalikanTatapMuka' => (bool) config('sister.honor.kalikan_tatap_muka', true)]);
    }

    /**
     * GET /api/honor-saya?smt= : rincian kelas dosen yang SEDANG LOGIN.
     * Dosen dicari dari NIP akun ke pegawai.id_sdm; request tidak menerima id dosen, jadi tidak bisa melihat dosen lain.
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

    /** GET /api/honor/{idSdm}?smt= : rincian kelas satu dosen */
    public function show(Request $request, string $idSdm): JsonResponse
    {
        $smt = (string) $request->query('smt', SemesterHelper::terkini());
        if (!SemesterHelper::valid($smt)) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }
        $rows = DB::table('kelas_bkd')->where('id_sdm', $idSdm)->where('id_smt', $smt)
            ->orderBy('mata_kuliah')->orderBy('kelas')->get();
        if ($rows->isEmpty()) {
            return response()->json(['message' => 'Belum ada data BKD untuk dosen dan periode ini. Jalankan sinkronisasi.'], 404);
        }

        $p = DB::table('pegawai')->where('id_sdm', $idSdm)->first(['nip', 'nama_pegawai']);
        $nip = $p->nip ?? null;
        [$kel, $wajib, $maks, $sumber] = HonorKelasService::kelompok($idSdm, $nip, $smt);
        $jenis = HonorKelasService::jenisDosen($nip);
        $v = DB::table('verifikasi_honor')->where('id_sdm', $idSdm)->where('id_smt', $smt)->first();

        $pph = (float) config('sister.honor.pph_persen', 12);
        $kelas = $rows->map(fn ($r) => LaporanHonor::kelas($r))->all();

        return response()->json(['data' => [
            'nip' => $nip,
            'idSdm' => $idSdm,
            'nama' => $p->nama_pegawai ?? $rows->first()->nama_sdm,
            'jenis' => $jenis,
            'jabatanFungsional' => $rows->pluck('jabatan_fungsional')->filter()->first(),
            'golongan' => $rows->pluck('golongan')->filter()->first(),
            'kelompok' => $kel,
            'sksWajib' => $wajib,
            'sksMaks' => $maks,
            'sumberKelompok' => $sumber,
            'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)],
            'pphPersen' => $pph,
            'kalikanTatapMuka' => (bool) config('sister.honor.kalikan_tatap_muka', true),
            'verifikasi' => [
                'status' => $v->status ?? 'belum',
                'label' => LaporanHonor::labelVerifikasi($v->status ?? null),
                'catatan' => $v->catatan ?? null,
                'pada' => $v->diverifikasi_pada ?? null,
            ],
            'kelas' => $kelas,
            'ringkasan' => LaporanHonor::ringkasan($kelas, $pph),
        ]]);
    }
}