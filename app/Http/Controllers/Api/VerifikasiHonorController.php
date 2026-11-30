<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\LaporanHonor;
use App\Services\Bkd\VerifikasiHonor;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Persetujuan / penolakan honor oleh role Keuangan.
 * POST /api/verifikasi-honor/{jenis}   jenis: pengajaran | non-pengajaran
 *   body: idSdm, smt, status (terverifikasi | ditolak), catatan (wajib bila ditolak)
 */
class VerifikasiHonorController extends Controller
{
    public function simpan(Request $request, string $jenis): JsonResponse
    {
        $akun = $request->user('akun');
        if (!$akun) {
            return response()->json(['message' => 'Sesi habis. Silakan login ulang.'], 401);
        }
        if (!VerifikasiHonor::punyaRoleKeuangan($akun->nip)) {
            return response()->json(['message' => 'Hanya role Keuangan yang dapat memverifikasi honor.'], 403);
        }
        if (!VerifikasiHonor::jenisValid($jenis)) {
            return response()->json(['message' => 'Jenis verifikasi tidak dikenal.'], 404);
        }

        $d = $request->validate([
            'idSdm' => 'required|string|max:36',
            'smt' => 'required|string',
            'status' => 'required|in:terverifikasi,ditolak',
            'catatan' => 'nullable|string|max:1000',
        ]);
        if (!SemesterHelper::valid($d['smt'])) {
            return response()->json(['message' => 'Periode tidak valid.', 'errors' => ['smt' => ['Periode tidak valid.']]], 422);
        }
        $catatan = isset($d['catatan']) ? trim($d['catatan']) : '';
        if ($d['status'] === 'ditolak' && mb_strlen($catatan) < 3) {
            return response()->json(['message' => 'Alasan penolakan wajib diisi.', 'errors' => ['catatan' => ['Alasan penolakan wajib diisi.']]], 422);
        }
        if (!VerifikasiHonor::adaData($jenis, $d['idSdm'], $d['smt'])) {
            return response()->json(['message' => 'Belum ada data honor untuk dosen dan periode ini.'], 404);
        }

        $ada = VerifikasiHonor::ambil($jenis, $d['idSdm'], $d['smt']);
        if ($ada && $ada->status === 'terverifikasi') {
            return response()->json(['message' => 'Data sudah terverifikasi dan terkunci.'], 409);
        }

        $v = VerifikasiHonor::simpan($jenis, $d['idSdm'], $d['smt'], $d['status'], $catatan, $akun->nip);

        return response()->json([
            'message' => $d['status'] === 'terverifikasi' ? 'Data honor diverifikasi.' : 'Data honor ditolak dan dikembalikan untuk direvisi.',
            'data' => [
                'status' => $v->status,
                'label' => LaporanHonor::labelVerifikasi($v->status),
                'catatan' => $v->catatan,
                'pada' => $v->diverifikasi_pada,
            ],
        ]);
    }
}