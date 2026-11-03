<?php

namespace App\Http\Controllers;

use App\Models\Pegawai;
use App\Models\User;
use App\Services\CasRestClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    // Form login mengirim mode: "sso" (diverifikasi CAS PNJ) atau "lokal" (akun dummy untuk development)
    public function login(Request $request)
    {
        return $request->input('mode') === 'sso'
            ? $this->loginSso($request)
            : $this->loginLokal($request);
    }

    // Login memakai username + password SSO PNJ (diverifikasi CAS lewat REST)
    private function loginSso(Request $request)
    {
        $data = $request->validate([
            'username' => 'required|string|max:100',
            'password' => 'required|string|max:200',
        ]);

        $hasil = app(CasRestClient::class)->authenticate($data['username'], $data['password']);

        if (!$hasil['ok']) {
            return match ($hasil['reason']) {
                'kredensial' => response()->json(['message' => 'Username atau password SSO salah.'], 422),
                'koneksi'    => response()->json([
                    'message' => 'Tidak dapat terhubung ke server SSO.'
                        // Rincian galat hanya ditampilkan saat development
                        . (app()->environment('local') && isset($hasil['detail']) ? ' (' . $hasil['detail'] . ')' : ''),
                ], 503),
                default      => response()->json([
                    'message' => 'Server SSO menolak permintaan (kode ' . ($hasil['status'] ?? '?') . ').'
                        // Cuplikan respons hanya ditampilkan saat development
                        . (app()->environment('local') && !empty($hasil['detail']) ? ' Respons: ' . $hasil['detail'] : ''),
                ], 502),
            };
        }

        // Cocokkan dengan akun lokal: username_sso, lalu NIP, lalu email
        $user = User::cariDariUsernameSso($hasil['username']);

        if (!$user || $user->status_akun !== 'aktif') {
            $pesan = app()->environment('local')
                ? "Akun SSO \"{$hasil['username']}\" belum terdaftar atau tidak aktif di sistem ini."
                : 'Akun SSO Anda belum terdaftar atau tidak aktif di sistem ini.';

            return response()->json(['message' => $pesan], 403);
        }

        $this->mulaiSesi($request, $user);

        return response()->json(['user' => $this->payload($user)]);
    }

    // Login akun lokal (NIP + password), untuk development
    private function loginLokal(Request $request)
    {
        // Hanya berjalan di lingkungan development (APP_ENV=local), mati otomatis di produksi
        if (!app()->environment('local')) {
            return response()->json(['message' => 'Login dummy tidak diaktifkan.'], 403);
        }

        // Form login mengirim field "username"; pada mode lokal nilainya dipakai sebagai NIP
        $data = $request->validate([
            'username' => 'required|string',
            'password' => 'required|string',
        ]);

        $user = Pegawai::find(trim($data['username']))?->akun;

        if (!$user
            || $user->status_akun !== 'aktif'
            || !$user->password
            || !Hash::check($data['password'], $user->password)) {
            return response()->json(['message' => 'NIP atau password salah.'], 422);
        }

        $this->mulaiSesi($request, $user);

        return response()->json(['user' => $this->payload($user)]);
    }

    private function mulaiSesi(Request $request, User $user): void
    {
        Auth::login($user);
        $request->session()->regenerate();
        $request->session()->forget('role_aktif');

        // Satu role -> langsung aktif; lebih dari satu -> dipilih di halaman pilih role
        $roles = $user->pegawai->roles()->pluck('nama_role');
        if ($roles->count() === 1) {
            $request->session()->put('role_aktif', $roles->first());
        }
    }

    public function me(Request $request)
    {
        return response()->json(['user' => $this->payload($request->user())]);
    }

    public function selectRole(Request $request)
    {
        $data = $request->validate(['role' => 'required|string']);

        $roles = $request->user()->pegawai->roles()->pluck('nama_role');
        if (!$roles->contains($data['role'])) {
            return response()->json(['message' => 'Role tidak dimiliki akun ini.'], 403);
        }

        $request->session()->put('role_aktif', $data['role']);

        return response()->json(['user' => $this->payload($request->user())]);
    }

    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return response()->json(['message' => 'Berhasil keluar.']);
    }

    private function payload($user): array
    {
        $pegawai = $user->pegawai;

        return [
            'nip'        => $pegawai->nip,
            'nama'       => $pegawai->nama_pegawai,
            'roles'      => $pegawai->roles()->pluck('nama_role'),
            'role_aktif' => session('role_aktif'),
        ];
    }
}