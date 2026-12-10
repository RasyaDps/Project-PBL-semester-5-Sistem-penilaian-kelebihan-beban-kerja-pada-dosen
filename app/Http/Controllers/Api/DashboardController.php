<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\HonorNonPengajaran;
use App\Services\Bkd\VerifikasiHonor;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Data ringkas untuk dashboard.
 *  GET /api/dashboard/ringkasan?smt=  : Pimpinan/Keuangan (jumlah dosen, status verifikasi per jenis honor)
 *  GET /api/dashboard/admin           : Super Admin (jumlah akun per status dan per role)
 * Nominal honor per jurusan diambil frontend dari /api/rekap-honor (hanya yang terverifikasi).
 */
class DashboardController extends Controller
{
    public function ringkasan(Request $request): JsonResponse
    {
        $smt = (string) $request->query('smt', SemesterHelper::terkini());
        if (!SemesterHelper::valid($smt)) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }

        // dosen = pegawai berkategori dosen/pendidik (atau pegawai.tipe_dosen terisi), sama dengan yang disinkronkan.
        // Tidak memakai role "Dosen": semua pegawai hasil tarikan Academia (termasuk tendik) diberi role itu.
        $totalDosen = DB::table('pegawai as p')
            ->where(function ($q) {
                $q->whereNotNull('p.tipe_dosen')
                    ->orWhereIn(DB::raw('LOWER(p.jenis_sdm)'), ['dosen', 'pendidik']);
            })
            ->distinct()->count('p.nip');

        $peng = $this->status(
            VerifikasiHonor::PENGAJARAN, $smt,
            DB::table('distribusi_sks')->where('id_tahun_akademik', $smt)->distinct()->pluck('id_sdm')->all()
        );
        $non = $this->statusNonPengajaran($smt);

        return response()->json(['data' => [
            'totalDosen' => $totalDosen,
            'pengajaran' => $peng,
            'nonPengajaran' => $non,
            'menunggu' => $peng['menunggu'] + $non['menunggu'],
            'terverifikasi' => $peng['terverifikasi'] + $non['terverifikasi'],
            'ditolak' => $peng['ditolak'] + $non['ditolak'],
        ], 'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)]]);
    }

    public function admin(): JsonResponse
    {
        $perStatus = DB::table('akun')->selectRaw('status_akun, count(*) as n')->groupBy('status_akun')->pluck('n', 'status_akun');
        $total = (int) $perStatus->sum();
        $aktif = (int) ($perStatus['aktif'] ?? 0);

        $perRole = DB::table('pegawai_role as pr')
            ->join('roles as ro', 'ro.id_role', '=', 'pr.id_role')
            ->join('akun as a', 'a.nip', '=', 'pr.nip')
            ->selectRaw('ro.nama_role as role, count(distinct pr.nip) as n')
            ->groupBy('ro.nama_role')->orderByDesc('n')->get()
            ->map(fn ($r) => ['role' => $r->role, 'jumlah' => (int) $r->n])->all();

        return response()->json(['data' => [
            'total' => $total,
            'aktif' => $aktif,
            'nonaktif' => $total - $aktif,
            'diblokir' => (int) ($perStatus['diblokir'] ?? 0),
            'pernahLogin' => DB::table('akun')->whereNotNull('terakhir_login')->count(),
            'login7Hari' => DB::table('akun')->where('terakhir_login', '>=', now()->subDays(7))->count(),
            'perRole' => $perRole,
        ]]);
    }

    /**
     * Non-pengajaran dihitung per dosen dari dua kategori (Pendidikan, Penunjang): ditolak bila salah satu ditolak,
     * terverifikasi bila semua kategori yang berdata sudah terverifikasi, selain itu menunggu.
     */
    private function statusNonPengajaran(string $smt): array
    {
        $berdata = [];
        foreach (DB::table('kegiatan_non_pengajaran')->where('id_smt', $smt)->get(['id_sdm', 'id_katgiat', 'kategori']) as $r) {
            $tab = HonorNonPengajaran::tab(HonorNonPengajaran::jenisKegiatan((array) $r));
            $berdata[$r->id_sdm][$tab === HonorNonPengajaran::TAB_PENUNJANG ? 'penunjang' : 'pendidikan'] = true;
        }
        $status = DB::table('verifikasi_honor_non_pengajaran')->where('id_smt', $smt)->get(['id_sdm', 'kategori', 'status'])
            ->groupBy('id_sdm')->map(fn ($g) => $g->pluck('status', 'kategori'));

        $ok = $tolak = 0;
        foreach ($berdata as $idSdm => $kategori) {
            $daftar = [];
            foreach (array_keys($kategori) as $k) {
                $daftar[] = ($status->get($idSdm)[$k] ?? 'belum');
            }
            if (in_array('ditolak', $daftar, true)) {
                $tolak++;
            } elseif (count(array_filter($daftar, fn ($x) => $x === 'terverifikasi')) === count($daftar)) {
                $ok++;
            }
        }
        $total = count($berdata);

        return ['total' => $total, 'terverifikasi' => $ok, 'ditolak' => $tolak, 'menunggu' => max(0, $total - $ok - $tolak)];
    }

    /** @param array<int,string> $berdata id_sdm yang punya data honor pada semester itu */
    private function status(string $jenis, string $smt, array $berdata): array
    {
        $st = DB::table(VerifikasiHonor::tabel($jenis))->where('id_smt', $smt)->whereIn('id_sdm', $berdata ?: [''])
            ->pluck('status', 'id_sdm');
        $ok = $st->filter(fn ($s) => $s === 'terverifikasi')->count();
        $tolak = $st->filter(fn ($s) => $s === 'ditolak')->count();
        $total = count($berdata);

        return [
            'total' => $total,
            'terverifikasi' => $ok,
            'ditolak' => $tolak,
            'menunggu' => max(0, $total - $ok - $tolak),
        ];
    }
}