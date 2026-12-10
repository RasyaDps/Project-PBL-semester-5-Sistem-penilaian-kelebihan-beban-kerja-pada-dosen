<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\PajakHonor;
use App\Services\Bkd\VerifikasiHonor;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Rekap honorarium per dosen untuk satu semester, HANYA dari data yang sudah diverifikasi Keuangan.
 * Honor pengajaran dan non-pengajaran diverifikasi terpisah: bagian yang belum terverifikasi dihitung 0.
 * Angka yang dipakai = bruto_saat_verifikasi (angka yang disetujui Keuangan, terkunci).
 * PPh 21 dihitung per dosen menurut golongannya (Gol IV 15%, III 5%, II/I 0%; lihat PajakHonor).
 *
 * GET /api/rekap-honor?smt=20261
 */
class RekapHonorController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $smt = (string) $request->query('smt', SemesterHelper::terkini());
        if (!SemesterHelper::valid($smt)) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }
        $pph = (float) config('sister.honor.pph_persen', 12);

        $peng = $this->terverifikasi(VerifikasiHonor::PENGAJARAN, $smt);
        $non = $this->terverifikasi(VerifikasiHonor::NON_PENGAJARAN, $smt);
        $ids = array_values(array_unique(array_merge(array_keys($peng), array_keys($non))));

        $pegawai = collect();
        if ($ids) {
            $jurusan = 'p.program_studi';
            $pegawai = DB::table('pegawai as p')
                ->whereIn('p.id_sdm', $ids)
                ->get(['p.id_sdm', 'p.nip', 'p.nama_pegawai', $jurusan])->keyBy('id_sdm');
        }

        $data = [];
        foreach ($ids as $id) {
            $p = $pegawai->get($id);
            $a = (int) ($peng[$id] ?? 0);
            $b = (int) ($non[$id] ?? 0);
            $bruto = $a + $b;
            $persen = PajakHonor::persen(PajakHonor::golonganDosen($id, $smt, $p->nip ?? null), $pph);
            $pajak = (int) round($bruto * $persen / 100);
            $data[] = [
                'idSdm' => $id,
                'nip' => $p->nip ?? null,
                'nama' => $p->nama_pegawai ?? $id,
                'jurusan' => $p->program_studi ?? null,
                'pengajaran' => $a,
                'nonPengajaran' => $b,
                'pengajaranTerverifikasi' => array_key_exists($id, $peng),
                'nonPengajaranTerverifikasi' => array_key_exists($id, $non),
                'bruto' => $bruto,
                'pphPersen' => $persen,
                'pajak' => $pajak,
                'netto' => $bruto - $pajak,
            ];
        }
        usort($data, fn ($x, $y) => strcasecmp((string) $x['nama'], (string) $y['nama']));

        return response()->json([
            'data' => $data,
            'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)],
            'pphPersen' => $pph,
            'pphGolongan' => (array) config('sister.honor.pph_golongan', ['IV' => 15, 'III' => 5, 'II' => 0, 'I' => 0]),
        ]);
    }

    /** @return array<string,int> id_sdm => bruto yang disetujui Keuangan */
    private function terverifikasi(string $jenis, string $smt): array
    {
        $out = [];
        $rows = DB::table(VerifikasiHonor::tabel($jenis))->where('id_smt', $smt)->where('status', 'terverifikasi')->get();
        foreach ($rows as $r) {
            // non-pengajaran: satu baris per kategori (Pendidikan / Penunjang); angkanya dijumlahkan per dosen
            $jenisBaris = $jenis === VerifikasiHonor::PENGAJARAN ? $jenis : VerifikasiHonor::jenisDariKategori($r->kategori ?? null);
            // data lama tanpa bruto tersimpan: hitung dari data honor yang ada sekarang
            $nilai = $r->bruto_saat_verifikasi !== null
                ? (int) $r->bruto_saat_verifikasi
                : VerifikasiHonor::bruto($jenisBaris, $r->id_sdm, $smt);
            $out[$r->id_sdm] = ($out[$r->id_sdm] ?? 0) + $nilai;
        }

        return $out;
    }
}