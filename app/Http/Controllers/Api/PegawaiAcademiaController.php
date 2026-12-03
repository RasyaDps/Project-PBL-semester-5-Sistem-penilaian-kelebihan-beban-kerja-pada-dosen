<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PegawaiAcademiaService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Tombol "Tarik semua dosen/pegawai dari Academia". Dikendalikan halaman (satu permintaan = satu halaman / satu pegawai)
 * supaya ada progres dan tidak kena batas waktu.
 *   GET  /api/pegawai/academia/halaman?page=N   -> daftar satu halaman
 *   POST /api/pegawai/academia/proses  {idSdm}  -> tarik detail + cocokkan dengan DB
 */
class PegawaiAcademiaController extends Controller
{
    public function halaman(Request $request, PegawaiAcademiaService $svc): JsonResponse
    {
        $page = max(1, (int) $request->query('page', 1));
        try {
            $items = $svc->halaman($page);
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        return response()->json([
            'data' => $items,
            'halamanMaks' => (int) config('academia.pegawai_halaman_maks', 14),
            'limit' => (int) config('academia.pegawai_limit', 100),
        ]);
    }

    public function proses(Request $request, PegawaiAcademiaService $svc): JsonResponse
    {
        $d = $request->validate(['idSdm' => 'required|string|max:36', 'hanyaDosen' => 'nullable|boolean']);

        return response()->json(['data' => $svc->proses($d['idSdm'], (bool) ($d['hanyaDosen'] ?? false))]);
    }
}