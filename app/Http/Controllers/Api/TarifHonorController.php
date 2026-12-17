<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\PenentuStatusKelas;
use App\Services\TarifAcademiaService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use RuntimeException;

/**
 * Master tarif honor pengajaran per SKS (tabel tarif_honor).
 * Kunci pencocokan oleh perhitungan honor: jenis_kelas + jabatan_golongan.
 * jabatan_golongan tanpa golongan (mis. "Lektor") berlaku untuk semua golongan jabfung itu.
 */
class TarifHonorController extends Controller
{
    private const JENIS = ['REGULER', 'KERJASAMA', 'PASCASARJANA'];

    /** GET /api/tarif-honor?jenis=&q= */
    public function index(Request $request): JsonResponse
    {
        $query = DB::table('tarif_honor')->orderBy('jenis_kelas')->orderBy('jabatan_golongan');

        $jenis = strtoupper(trim((string) $request->query('jenis', '')));
        if (in_array($jenis, self::JENIS, true)) {
            $query->where('jenis', $jenis);
        }

        $q = mb_strtolower(trim((string) $request->query('q', '')));
        if ($q !== '') {
            $like = '%' . $q . '%';
            $query->where(function ($w) use ($like) {
                $w->whereRaw('lower(jenis_kelas) like ?', [$like])
                    ->orWhereRaw('lower(jabatan_golongan) like ?', [$like])
                    ->orWhereRaw('lower(coalesce(pt_kerjasama, \'\')) like ?', [$like]);
            });
        }

        return response()->json(['data' => $query->get()->map(fn ($r) => $this->baris($r))->values()]);
    }

    /** POST /api/tarif-honor/sinkron-academia : tarik semua tarif dari Academia, gantikan isi tabel (termasuk data seeder). */
    public function sinkronAcademia(TarifAcademiaService $service): JsonResponse
    {
        @set_time_limit(300);
        try {
            $h = $service->sinkron();
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        $pesan = "Tarif ditarik dari Academia: {$h['tersimpan']} tersimpan, {$h['dihapus']} data lama dihapus"
            . ($h['dilewati'] ? ", {$h['dilewati']} baris dilewati (data tidak lengkap)" : '') . '.';

        $pesan .= $this->hitungUlangHonor();

        return response()->json(['message' => $pesan] + $h);
    }

    /** GET /api/tarif-honor/opsi : isian saran untuk form */
    public function opsi(): JsonResponse
    {
        $ambil = fn (string $kolom) => DB::table('tarif_honor')->whereNotNull($kolom)->where($kolom, '!=', '')
            ->distinct()->orderBy($kolom)->pluck($kolom);

        return response()->json(['data' => [
            'jenis' => self::JENIS,
            'ptKerjasama' => $ambil('pt_kerjasama'),
            'jenisKelas' => $ambil('jenis_kelas'),
            'jabatan' => $ambil('jabatan_golongan'),
        ]]);
    }

    /** Honor pengajaran yang sudah tersimpan TIDAK ikut berubah; tarif baru dipakai setelah data pengajaran ditarik ulang. */
    private function hitungUlangHonor(): string
    {
        return ' Honor pengajaran yang sudah tersimpan belum berubah; tarik ulang data pengajaran untuk memakai tarif ini.';
    }

    /** POST /api/tarif-honor */
    public function store(Request $request): JsonResponse
    {
        $d = $this->validasi($request);
        if ($bentrok = $this->bentrok($d, null)) {
            return $bentrok;
        }

        $id = DB::table('tarif_honor')->insertGetId($d + ['created_at' => now(), 'updated_at' => now()]);

        return response()->json(['message' => 'Tarif berhasil ditambahkan.' . $this->hitungUlangHonor(), 'data' => $this->satu($id)], 201);
    }

    /**
     * PUT /api/tarif-honor/{id}
     * Edit hanya mengubah tarifnya (honor) dan masa berlakunya. Jenis, PT kerjasama, jenis kelas, dan jabatan
     * tidak bisa diubah; untuk itu hapus lalu tambah tarif baru. Field lain di request diabaikan.
     */
    public function update(Request $request, int $id): JsonResponse
    {
        if (!DB::table('tarif_honor')->where('id', $id)->exists()) {
            return response()->json(['message' => 'Tarif tidak ditemukan.'], 404);
        }
        $d = $request->validate([
            'honor' => 'required|integer|min:0',
            'tanggal_expired' => 'nullable|date',
        ]);

        DB::table('tarif_honor')->where('id', $id)->update([
            'honor' => $d['honor'],
            'tanggal_expired' => $d['tanggal_expired'] ?? null,
            'updated_at' => now(),
        ]);

        return response()->json(['message' => 'Tarif berhasil diperbarui.' . $this->hitungUlangHonor(), 'data' => $this->satu($id)]);
    }

    /** DELETE /api/tarif-honor/{id} */
    public function destroy(int $id): JsonResponse
    {
        $hapus = DB::table('tarif_honor')->where('id', $id)->delete();

        return $hapus
            ? response()->json(['message' => 'Tarif dihapus.' . $this->hitungUlangHonor()])
            : response()->json(['message' => 'Tarif tidak ditemukan.'], 404);
    }

    // ------------------------------------------------------------------

    private function validasi(Request $request): array
    {
        $request->merge(['jenis' => strtoupper(str_replace(' ', '', (string) $request->input('jenis', ''))) ?: null]);

        $v = $request->validate([
            'jenis' => ['nullable', Rule::in(self::JENIS)],
            'pt_kerjasama' => 'nullable|string|max:100',
            'kode_kerjasama' => 'nullable|string|max:10',
            'jenis_kelas' => 'required|string|max:150',
            'jabatan_golongan' => 'required|string|max:150',
            'honor' => 'required|integer|min:0',
            'tanggal_expired' => 'nullable|date',
        ]);

        // "Lektor ---" -> "Lektor": tarif tanpa golongan cukup ditulis jabfungnya
        $v['jabatan_golongan'] = PenentuStatusKelas::bersihkanJabatanTarif($v['jabatan_golongan']);
        $v['jenis_kelas'] = trim(preg_replace('/\s+/', ' ', $v['jenis_kelas']));
        $v['pt_kerjasama'] = isset($v['pt_kerjasama']) ? trim($v['pt_kerjasama']) ?: null : null;
        $v['kode_kerjasama'] = isset($v['kode_kerjasama']) ? trim($v['kode_kerjasama']) ?: null : null;
        $v['tanggal_expired'] = $v['tanggal_expired'] ?? null;

        return $v;
    }

    /** Pasangan (jenis_kelas, jabatan_golongan) harus unik, tanpa membedakan huruf besar/kecil. */
    private function bentrok(array $d, ?int $id): ?JsonResponse
    {
        $ada = DB::table('tarif_honor')
            ->whereRaw('lower(jenis_kelas) = ?', [mb_strtolower($d['jenis_kelas'])])
            ->whereRaw('lower(jabatan_golongan) = ?', [mb_strtolower($d['jabatan_golongan'])])
            ->when($id, fn ($q) => $q->where('id', '!=', $id))
            ->exists();

        if (!$ada) {
            return null;
        }
        $pesan = 'Tarif untuk jenis kelas dan jabatan ini sudah ada. Ubah baris yang sudah ada.';

        return response()->json(['message' => $pesan, 'errors' => ['jabatan_golongan' => [$pesan]]], 422);
    }

    private function satu(int $id): array
    {
        return $this->baris(DB::table('tarif_honor')->where('id', $id)->first());
    }

    private function baris(object $r): array
    {
        return [
            'id' => $r->id,
            'jenis' => $r->jenis,
            'ptKerjasama' => $r->pt_kerjasama,
            'kodeKerjasama' => $r->kode_kerjasama,
            'jenisKelas' => $r->jenis_kelas,
            'jabatan' => $r->jabatan_golongan,
            'honor' => (int) $r->honor,
            'expired' => $r->tanggal_expired ? substr((string) $r->tanggal_expired, 0, 10) : null,
            'kedaluwarsa' => $r->tanggal_expired ? Carbon::parse($r->tanggal_expired)->lt(Carbon::today()) : false,
        ];
    }
}