<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Akun;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * Login tanpa SSO: NIP + password dari tabel akun, memakai sesi (cookie) bawaan Laravel lewat guard "akun".
 * Tanpa paket tambahan. Route-nya ada di routes/web.php (group web membawa sesi dan CSRF).
 * Role dibaca dari pegawai_role. Role aktif dipilih di sisi halaman (satu akun boleh punya beberapa role).
 */
class AuthController extends Controller
{
    /** POST /api/auth/login {nip, password} */
    public function login(Request $request): JsonResponse
    {
        $d = $request->validate([
            'nip' => 'required|string|max:50',
            'password' => 'required|string|max:100',
        ]);
        $nip = trim($d['nip']);

        $akun = Akun::where('nip', $nip)->first();
        // Password selalu diperiksa (juga saat NIP tidak ada) supaya waktu respons tidak membocorkan NIP yang valid
        $cocok = Hash::check($d['password'], $akun->password ?? Hash::make(Str::random(16)));
        if (!$akun || !$cocok) {
            return response()->json(['message' => 'NIP atau password salah.'], 401);
        }
        if ($akun->status_akun !== 'aktif') {
            return response()->json(['message' => 'Akun tidak aktif. Hubungi administrator.'], 403);
        }

        $roles = $this->roles($akun->nip);
        if (!$roles) {
            return response()->json(['message' => 'Akun ini belum memiliki role. Hubungi administrator.'], 403);
        }

        Auth::guard('akun')->login($akun);
        $request->session()->regenerate(); // id sesi baru setelah login (mencegah session fixation)
        DB::table('akun')->where('nip', $akun->nip)->update(['terakhir_login' => now()]);

        return response()->json(['user' => $this->user($akun->nip)]);
    }

    /** GET /api/auth/me : data pengguna terbaru (role bisa berubah sejak login); 401 bila sesi sudah habis */
    public function me(Request $request): JsonResponse
    {
        return response()->json(['user' => $this->user($request->user('akun')->nip)]);
    }

    /** POST /api/auth/logout : mengakhiri sesi */
    public function logout(Request $request): JsonResponse
    {
        Auth::guard('akun')->logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Berhasil keluar.']);
    }

    /** GET /api/auth/profil : profil pengguna yang sedang login (hanya baca) */
    public function profil(Request $request): JsonResponse
    {
        $nip = $request->user('akun')->nip;
        $p = DB::table('pegawai as p')
            ->leftJoin('dosen_tetap as dt', 'dt.nip', '=', 'p.nip')
            ->leftJoin('dosen_partime as dp', 'dp.nip', '=', 'p.nip')
            ->where('p.nip', $nip)
            ->first([
                'p.nip', 'p.nama_pegawai', 'p.nidn', 'p.nama_status_pegawai',
                'dt.nip as tetap', 'dp.nip as partime',
                'dt.program_studi', 'dt.jabatan_fungsional', 'dt.golongan',
                'dt.tugas_tambahan', 'dt.tugas_mulai', 'dt.tugas_selesai',
            ]);
        if (!$p) {
            return response()->json(['message' => 'Data pegawai tidak ditemukan.'], 404);
        }
        $tgl = fn ($v) => $v ? substr((string) $v, 0, 10) : null;

        return response()->json(['data' => [
            'nip' => $p->nip,
            'nama' => $p->nama_pegawai,
            'nidn' => $p->nidn,
            'statusPegawai' => $p->nama_status_pegawai,
            'jenis' => $p->tetap ? 'tetap' : ($p->partime ? 'partime' : null),
            'programStudi' => $p->program_studi,
            'jabatanFungsional' => $p->jabatan_fungsional,
            'golongan' => $p->golongan,
            'tugasTambahan' => $p->tugas_tambahan,
            'tugasMulai' => $tgl($p->tugas_mulai),
            'tugasSelesai' => $tgl($p->tugas_selesai),
            'roles' => $this->roles($nip),
        ]]);
    }

    // ------------------------------------------------------------------

    private function user(string $nip): array
    {
        $p = DB::table('pegawai')->where('nip', $nip)->first(['nama_pegawai']);

        return ['nip' => $nip, 'nama' => $p->nama_pegawai ?? $nip, 'roles' => $this->roles($nip)];
    }

    /** @return string[] nama role, urut sesuai id_role */
    private function roles(string $nip): array
    {
        return DB::table('pegawai_role as pr')
            ->join('roles as r', 'r.id_role', '=', 'pr.id_role')
            ->where('pr.nip', $nip)
            ->orderBy('r.id_role')
            ->pluck('r.nama_role')
            ->all();
    }
}