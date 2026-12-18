<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Bkd\HonorNonPengajaran;
use App\Services\Bkd\VerifikasiHonor;
use App\Support\SemesterHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/**
 * Data ringkas untuk dashboard.
 *  GET /api/dashboard/ringkasan?smt=  : Pimpinan/Keuangan (jumlah dosen, status verifikasi per jenis honor)
 *  GET /api/dashboard/total-honor?smt= : Pimpinan/Keuangan (nominal honor yang sudah diverifikasi dibanding total seluruh honor)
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

    /**
     * Nominal honor yang sudah diverifikasi dibanding total seluruh honor pada satu semester.
     * Total seluruh honor = honor yang sudah terverifikasi (angka yang terkunci saat verifikasi)
     * + honor yang belum terverifikasi (dihitung dari data saat ini). Honor yang ditolak ikut dihitung sebagai belum terverifikasi.
     */
    public function totalHonor(Request $request): JsonResponse
    {
        $smt = (string) $request->query('smt', SemesterHelper::terkini());
        if (!SemesterHelper::valid($smt)) {
            return response()->json(['message' => 'Periode tidak valid.'], 422);
        }

        $peng = $this->nominalPengajaran($smt);
        $non = $this->nominalNonPengajaran($smt);
        $semua = $peng['semua'] + $non['semua'];
        $ok = $peng['terverifikasi'] + $non['terverifikasi'];

        return response()->json(['data' => [
            'pengajaran' => $peng,
            'nonPengajaran' => $non,
            'semua' => $semua,
            'terverifikasi' => $ok,
            'belum' => max(0, $semua - $ok),
            'persen' => $semua > 0 ? round($ok / $semua * 100, 1) : 0,
        ], 'semester' => ['kode' => $smt, 'label' => SemesterHelper::label($smt)]]);
    }

    /** @return array{semua:int,terverifikasi:int} */
    private function nominalPengajaran(string $smt): array
    {
        $ids = DB::table('distribusi_sks')->where('id_tahun_akademik', $smt)->distinct()->pluck('id_sdm')->all();
        $terverif = DB::table(VerifikasiHonor::tabel(VerifikasiHonor::PENGAJARAN))
            ->where('id_smt', $smt)->where('status', 'terverifikasi')->get(['id_sdm', 'bruto_saat_verifikasi'])->keyBy('id_sdm');

        // menghitung honor tiap dosen cukup berat: hasilnya disimpan sebentar. Status verifikasi tetap dibaca langsung agar selalu terbaru.
        $saatIni = Cache::remember("dashboard.bruto.pengajaran.$smt", 300, function () use ($ids, $smt) {
            $out = [];
            foreach ($ids as $id) {
                $out[$id] = VerifikasiHonor::bruto(VerifikasiHonor::PENGAJARAN, $id, $smt);
            }

            return $out;
        });

        $semua = $ok = 0;
        foreach (array_unique(array_merge($ids, $terverif->keys()->all())) as $id) {
            $hitung = $saatIni[$id] ?? VerifikasiHonor::bruto(VerifikasiHonor::PENGAJARAN, $id, $smt);
            if ($terverif->has($id)) {
                $nilai = $terverif[$id]->bruto_saat_verifikasi !== null ? (int) $terverif[$id]->bruto_saat_verifikasi : $hitung;
                $ok += $nilai;
                $semua += $nilai;
            } else {
                $semua += $hitung;
            }
        }

        return ['semua' => $semua, 'terverifikasi' => $ok];
    }

    /** @return array{semua:int,terverifikasi:int} satu angka per dosen per kategori (Pendidikan / Penunjang) */
    private function nominalNonPengajaran(string $smt): array
    {
        $pasangan = [];
        foreach (DB::table('kegiatan_non_pengajaran')->where('id_smt', $smt)->get(['id_sdm', 'id_katgiat', 'kategori']) as $r) {
            $tab = HonorNonPengajaran::tab(HonorNonPengajaran::jenisKegiatan((array) $r));
            $pasangan[$r->id_sdm][$tab === HonorNonPengajaran::TAB_PENUNJANG ? 'penunjang' : 'pendidikan'] = true;
        }
        $terverif = DB::table('verifikasi_honor_non_pengajaran')->where('id_smt', $smt)->where('status', 'terverifikasi')
            ->get(['id_sdm', 'kategori', 'bruto_saat_verifikasi'])->groupBy('id_sdm')->map(fn ($g) => $g->keyBy('kategori'));

        $saatIni = Cache::remember("dashboard.bruto.non-pengajaran.$smt", 300, function () use ($pasangan, $smt) {
            $out = [];
            foreach ($pasangan as $id => $kategori) {
                foreach (array_keys($kategori) as $k) {
                    $out["$id|$k"] = VerifikasiHonor::bruto(VerifikasiHonor::jenisDariKategori($k), $id, $smt);
                }
            }

            return $out;
        });

        $semua = $ok = 0;
        foreach ($pasangan as $id => $kategori) {
            foreach (array_keys($kategori) as $k) {
                $hitung = $saatIni["$id|$k"] ?? VerifikasiHonor::bruto(VerifikasiHonor::jenisDariKategori($k), $id, $smt);
                $baris = $terverif->get($id)?->get($k);
                if ($baris) {
                    $nilai = $baris->bruto_saat_verifikasi !== null ? (int) $baris->bruto_saat_verifikasi : $hitung;
                    $ok += $nilai;
                    $semua += $nilai;
                } else {
                    $semua += $hitung;
                }
            }
        }

        return ['semua' => $semua, 'terverifikasi' => $ok];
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