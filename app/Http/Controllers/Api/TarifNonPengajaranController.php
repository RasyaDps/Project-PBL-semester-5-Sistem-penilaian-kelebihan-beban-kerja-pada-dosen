<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/** Master tarif honor non-pengajaran (tabel tarif_non_pengajaran). Daftar jenis tetap; yang diedit hanya angkanya. */
class TarifNonPengajaranController extends Controller
{
    /** GET /api/tarif-non-pengajaran */
    public function index(): JsonResponse
    {
        $rows = DB::table('tarif_non_pengajaran')->orderBy('id')->get()->map(fn ($r) => $this->baris($r))->values();

        return response()->json(['data' => $rows]);
    }

    /** PUT /api/tarif-non-pengajaran/{id} : ubah tarif Gol IV/III, porsi, dan masa berlaku */
    public function update(Request $request, int $id): JsonResponse
    {
        if (!DB::table('tarif_non_pengajaran')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Tarif tidak ditemukan.'], 404);
        }
        $d = $request->validate([
            'honor_gol_iv' => 'required|integer|min:0',
            'honor_gol_iii' => 'required|integer|min:0',
            'persen' => 'required|integer|min:0|max:100',
            'tanggal_expired' => 'nullable|date',
        ]);
        $d['tanggal_expired'] = $d['tanggal_expired'] ?? null;

        DB::table('tarif_non_pengajaran')->where('id', $id)->update($d + ['updated_at' => now()]);

        return response()->json([
            'message' => 'Tarif berhasil diperbarui.',
            'data' => $this->baris(DB::table('tarif_non_pengajaran')->where('id', $id)->first()),
        ]);
    }

    private function baris(object $r): array
    {
        return [
            'id' => $r->id,
            'kode' => $r->kode,
            'kelompok' => $r->kelompok,
            'jenisHonor' => $r->jenis_honor,
            'sumberData' => $r->sumber_data,
            'satuan' => $r->satuan,
            'persen' => (int) $r->persen,
            'honorGolIV' => (int) $r->honor_gol_iv,
            'honorGolIII' => (int) $r->honor_gol_iii,
            'expired' => $r->tanggal_expired ? substr((string) $r->tanggal_expired, 0, 10) : null,
            'kedaluwarsa' => $r->tanggal_expired ? Carbon::parse($r->tanggal_expired)->lt(Carbon::today()) : false,
            'catatan' => $r->catatan,
        ];
    }
}