<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PegawaiSisterService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use InvalidArgumentException;
use RuntimeException;

/**
 * Manajemen pengguna: pegawai + akun (login) + role + data dosen (tetap / part-time).
 * Kunci pegawai = NIP. Akun 1:1 dengan pegawai.
 */
class PegawaiController extends Controller
{
    private const KELOMPOK = ['DS', 'DT-1', 'DT-2', 'DT-3'];
    private const STATUS = ['aktif', 'nonaktif', 'diblokir'];

    /** GET /api/pegawai?q= */
    public function index(Request $request): JsonResponse
    {
        $q = mb_strtolower(trim((string) $request->query('q', '')));

        $query = DB::table('pegawai as p')
            ->leftJoin('akun as a', 'a.nip', '=', 'p.nip')
            ->leftJoin('dosen_tetap as dt', 'dt.nip', '=', 'p.nip')
            ->leftJoin('dosen_partime as dp', 'dp.nip', '=', 'p.nip')
            ->select(
                'p.nip', 'p.id_sdm', 'p.nama_pegawai', 'p.nidn', 'p.nuptk', 'p.nama_status_pegawai', 'p.jenis_sdm',
                'a.status_akun', 'a.terakhir_login',
                'dt.nip as tetap_nip',
                // data dosen_tetap diutamakan; bila kosong (mis. tendik) pakai data hasil tarikan Academia di tabel pegawai
                DB::raw($this->kolomAcademia() ? 'COALESCE(dt.golongan, p.golongan) as golongan' : 'dt.golongan'),
                DB::raw($this->kolomAcademia() ? 'COALESCE(dt.jabatan_fungsional, p.jabatan_fungsional) as jabatan_fungsional' : 'dt.jabatan_fungsional'),
                DB::raw($this->kolomAcademia() ? 'COALESCE(dt.program_studi, p.program_studi) as program_studi' : 'dt.program_studi'),
                'dt.kelompok_dosen',
                DB::raw($this->kolomAcademia() ? 'COALESCE(dt.tugas_tambahan, p.jabatan_struktural) as tugas_tambahan' : 'dt.tugas_tambahan'),
                'dt.tugas_mulai', 'dt.tugas_selesai',
                'dp.nip as partime_nip'
            )
            ->orderBy('p.nama_pegawai');

        if ($q !== '') {
            $like = '%' . $q . '%';
            $query->where(function ($w) use ($like) {
                $w->whereRaw('lower(p.nama_pegawai) like ?', [$like])
                    ->orWhere('p.nip', 'like', $like)
                    ->orWhere('p.nidn', 'like', $like);
            });
        }

        $rows = $query->get();

        $roles = DB::table('pegawai_role as pr')
            ->join('roles as r', 'r.id_role', '=', 'pr.id_role')
            ->whereIn('pr.nip', $rows->pluck('nip'))
            ->get(['pr.nip', 'r.nama_role'])
            ->groupBy('nip');

        return response()->json(['data' => $rows->map(fn ($r) => $this->baris($r, $roles->get($r->nip)))->values()]);
    }

    private function kolomAcademia(): bool
    {
        return \Illuminate\Support\Facades\Schema::hasColumn('pegawai', 'program_studi');
    }

    /** GET /api/roles */
    public function roles(): JsonResponse
    {
        return response()->json(['data' => DB::table('roles')->orderBy('id_role')->pluck('nama_role')]);
    }

    /** POST /api/pegawai/cari-sister  {nama?, nip?} */
    public function cariSister(Request $request, PegawaiSisterService $sister): JsonResponse
    {
        $request->validate(['nama' => 'nullable|string|max:255', 'nip' => 'nullable|string|max:50']);

        try {
            $hasil = $sister->cari($request->input('nama'), $request->input('nip'));
        } catch (InvalidArgumentException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        } catch (RuntimeException $e) {
            return response()->json(['message' => 'SISTER tidak dapat dihubungi: ' . $e->getMessage()], 502);
        }

        $terdaftar = DB::table('pegawai')->whereIn('nip', array_filter(array_column($hasil, 'nip')))->pluck('nip')->all();
        foreach ($hasil as &$h) {
            $h['sudah_terdaftar'] = in_array($h['nip'], $terdaftar, true);
        }
        unset($h);

        return response()->json(['data' => $hasil]);
    }

    /** POST /api/pegawai */
    public function store(Request $request): JsonResponse
    {
        $this->normalisasi($request);
        $d = $request->validate($this->aturan(null));

        DB::transaction(function () use ($d, $request) {
            $now = now();
            DB::table('pegawai')->insert([
                'nip' => $d['nip'],
                'id_sdm' => $d['id_sdm'] ?? null,
                'nama_pegawai' => $d['nama'],
                'nidn' => $d['nidn'] ?? null,
                'nuptk' => $d['nuptk'] ?? null,
                'nama_status_pegawai' => $d['status_pegawai'] ?? null,
                'jenis_sdm' => $d['jenis_sdm'] ?? null,
                'created_at' => $now,
                'updated_at' => $now,
            ]);
            DB::table('akun')->insert([
                'nip' => $d['nip'],
                'password' => filled($d['password'] ?? null) ? Hash::make($d['password']) : null,
                'status_akun' => $d['status'],
                'created_at' => $now,
                'updated_at' => $now,
            ]);
            $this->simpanRole($d['nip'], $d['roles'] ?? []);
            $this->simpanDosen($d['nip'], $d, $now);
        });

        return response()->json(['message' => 'Pengguna berhasil ditambahkan.', 'data' => $this->satu($d['nip'])], 201);
    }

    /** PUT /api/pegawai/{nip} */
    public function update(Request $request, string $nip): JsonResponse
    {
        if (!DB::table('pegawai')->where('nip', $nip)->exists()) {
            return response()->json(['message' => 'Pegawai tidak ditemukan.'], 404);
        }
        $this->normalisasi($request);
        $d = $request->validate($this->aturan($nip));

        $akunAda = DB::table('akun')->where('nip', $nip)->exists();

        DB::transaction(function () use ($d, $nip, $akunAda) {
            $now = now();

            $pegawai = ['nama_pegawai' => $d['nama'], 'nidn' => $d['nidn'] ?? null, 'updated_at' => $now];
            // kolom dari SISTER hanya diubah bila dikirim (tarik ulang), supaya tidak terhapus tanpa sengaja
            foreach (['id_sdm' => 'id_sdm', 'nuptk' => 'nuptk', 'status_pegawai' => 'nama_status_pegawai', 'jenis_sdm' => 'jenis_sdm'] as $dari => $ke) {
                if (array_key_exists($dari, $d) && $d[$dari] !== null) {
                    $pegawai[$ke] = $d[$dari];
                }
            }
            DB::table('pegawai')->where('nip', $nip)->update($pegawai);

            if ($akunAda) {
                $akun = ['status_akun' => $d['status'], 'updated_at' => $now];
                if (filled($d['password'] ?? null)) {
                    $akun['password'] = Hash::make($d['password']);
                }
                DB::table('akun')->where('nip', $nip)->update($akun);
            } else {
                DB::table('akun')->insert([
                    'nip' => $nip, 'password' => filled($d['password'] ?? null) ? Hash::make($d['password']) : null, 'status_akun' => $d['status'],
                    'created_at' => $now, 'updated_at' => $now,
                ]);
            }

            $this->simpanRole($nip, $d['roles'] ?? []);
            $this->simpanDosen($nip, $d, $now);
        });

        return response()->json(['message' => 'Data pengguna berhasil diperbarui.', 'data' => $this->satu($nip)]);
    }

    /** DELETE /api/pegawai/{nip}  (akun, role, dan data dosen ikut terhapus lewat cascade) */
    public function destroy(string $nip): JsonResponse
    {
        $hapus = DB::table('pegawai')->where('nip', $nip)->delete();

        return $hapus
            ? response()->json(['message' => 'Pengguna dihapus.'])
            : response()->json(['message' => 'Pegawai tidak ditemukan.'], 404);
    }

    // ------------------------------------------------------------------

    private function normalisasi(Request $request): void
    {
        $request->merge(['status' => strtolower((string) $request->input('status', 'aktif'))]);
    }

    private function aturan(?string $nip): array
    {
        return [
            'nama' => 'required|string|max:255',
            // NIP adalah kunci: pada update dikirim UI tetapi diabaikan (dipakai nilai dari URL)
            'nip' => $nip
                ? 'nullable|string|max:50'
                : ['required', 'string', 'max:50', Rule::unique('pegawai', 'nip')],
            'nidn' => 'nullable|string|max:30',
            'id_sdm' => ['nullable', 'string', 'max:36', Rule::unique('pegawai', 'id_sdm')->ignore($nip, 'nip')],
            'nuptk' => 'nullable|string|max:30',
            'status_pegawai' => 'nullable|string|max:100',
            'jenis_sdm' => 'nullable|string|max:100',

            'tipe' => ['nullable', Rule::in(['tetap', 'partime'])],
            'prodi' => 'nullable|string|max:150',
            'jabatan_fungsional' => 'nullable|string|max:100',
            'golongan' => 'nullable|string|max:100',
            'tugas_tambahan' => 'nullable|string|max:150',
            'tugas_mulai' => 'nullable|date',
            'tugas_selesai' => 'nullable|date',
            'kelompok' => ['nullable', Rule::in(self::KELOMPOK)],

            'password' => 'nullable|string|min:8|max:100', // kosong = akun tanpa password (login lewat SSO)
            'status' => ['required', Rule::in(self::STATUS)],
            'roles' => 'nullable|array',
            'roles.*' => ['string', Rule::exists('roles', 'nama_role')],
        ];
    }

    private function simpanRole(string $nip, array $namaRole): void
    {
        DB::table('pegawai_role')->where('nip', $nip)->delete();
        $ids = DB::table('roles')->whereIn('nama_role', $namaRole)->pluck('id_role');
        foreach ($ids as $id) {
            DB::table('pegawai_role')->insert(['nip' => $nip, 'id_role' => $id]);
        }
    }

    /** tipe 'tetap' -> dosen_tetap, 'partime' -> dosen_partime, kosong -> bukan dosen (keduanya dihapus). */
    private function simpanDosen(string $nip, array $d, $now): void
    {
        $tipe = $d['tipe'] ?? null;

        if ($tipe === 'tetap') {
            DB::table('dosen_partime')->where('nip', $nip)->delete();
            DB::table('dosen_tetap')->upsert(
                [[
                    'nip' => $nip,
                    'golongan' => $d['golongan'] ?? null,
                    'jabatan_fungsional' => $d['jabatan_fungsional'] ?? null,
                    'program_studi' => $d['prodi'] ?? null,
                    'kelompok_dosen' => $d['kelompok'] ?? null,
                    'tugas_tambahan' => $d['tugas_tambahan'] ?? null,
                    'tugas_mulai' => $d['tugas_mulai'] ?? null,
                    'tugas_selesai' => $d['tugas_selesai'] ?? null,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]],
                ['nip'],
                ['golongan', 'jabatan_fungsional', 'program_studi', 'kelompok_dosen', 'tugas_tambahan', 'tugas_mulai', 'tugas_selesai', 'updated_at']
            );
        } elseif ($tipe === 'partime') {
            DB::table('dosen_tetap')->where('nip', $nip)->delete();
            // tarif_kontrak & tanggal_expired diisi manual, jadi tidak ditimpa
            DB::table('dosen_partime')->insertOrIgnore(['nip' => $nip, 'created_at' => $now, 'updated_at' => $now]);
        } else {
            DB::table('dosen_tetap')->where('nip', $nip)->delete();
            DB::table('dosen_partime')->where('nip', $nip)->delete();
        }
    }

    private function satu(string $nip): ?array
    {
        $req = new Request(['q' => $nip]);
        $semua = $this->index($req)->getData(true)['data'];
        foreach ($semua as $r) {
            if ($r['nip'] === $nip) {
                return $r;
            }
        }

        return null;
    }

    /** Bentuk respons untuk UI. Status: aktif -> "Aktif", dst; pegawai tanpa akun -> "Tanpa akun". */
    private function baris(object $r, $roles): array
    {
        $tipe = $r->tetap_nip ? 'tetap' : ($r->partime_nip ? 'partime' : null);
        $jab = $r->jabatan_fungsional;
        $gol = $r->golongan;

        return [
            'id' => $r->nip,
            'nip' => $r->nip,
            'idSdm' => $r->id_sdm,
            'nama' => $r->nama_pegawai,
            'nidn' => $r->nidn,
            'nuptk' => $r->nuptk,
            'statusPegawai' => $r->nama_status_pegawai,
            'jenisSdm' => $r->jenis_sdm,
            'tipe' => $tipe,
            'prodi' => $r->program_studi,
            'jabatanFungsional' => $jab,
            'golongan' => $gol,
            'jafung' => trim(($jab ?? '') . ' ' . ($gol ?? '')),
            'tugasTambahan' => $r->tugas_tambahan,
            'tugasMulai' => $r->tugas_mulai,
            'tugasSelesai' => $r->tugas_selesai,
            'tugasMasihBerjalan' => $r->tugas_tambahan
                ? ($r->tugas_selesai === null || Carbon::parse($r->tugas_selesai)->gte(Carbon::today()))
                : false,
            'kelompok' => $r->kelompok_dosen,
            'roles' => $roles ? $roles->pluck('nama_role')->values()->all() : [],
            'terakhirLogin' => $r->terakhir_login,
            'lastLogin' => $r->status_akun === null
                ? '-'
                : ($r->terakhir_login ? Carbon::parse($r->terakhir_login)->locale('id')->diffForHumans() : 'Belum pernah login'),
            'status' => $r->status_akun === null ? 'Tanpa akun' : ucfirst($r->status_akun),
        ];
    }
}