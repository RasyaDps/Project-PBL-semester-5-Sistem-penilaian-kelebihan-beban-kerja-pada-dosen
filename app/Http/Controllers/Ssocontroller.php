<?php

namespace App\Http\Controllers;

use App\Models\Pegawai;
use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Http;

class SsoController extends Controller
{
    private function server(): string
    {
        return rtrim(config('services.cas.server'), '/');
    }

    // Nilai "service" harus SAMA PERSIS saat login dan saat validasi tiket,
    // dan cocok dengan serviceId yang didaftarkan di CAS.
    private function serviceUrl(): string
    {
        return rtrim(config('services.cas.service'), '/') . '/sso/callback';
    }

    // 1. Arahkan pengguna ke halaman login CAS
    public function login()
    {
        return redirect()->away(
            $this->server() . '/login?' . http_build_query(['service' => $this->serviceUrl()])
        );
    }

    // 2. CAS mengembalikan pengguna ke sini membawa ?ticket=...
    public function callback(Request $request)
    {
        $ticket = $request->query('ticket');
        if (!$ticket) {
            return $this->gagal('Tiket SSO tidak ditemukan.');
        }

        try {
            $response = Http::withOptions(['verify' => config('services.cas.verify_ssl')])
                ->timeout(10)
                ->get($this->server() . '/p3/serviceValidate', [
                    'service' => $this->serviceUrl(),
                    'ticket'  => $ticket,
                ]);
        } catch (ConnectionException $e) {
            return $this->gagal('Tidak dapat terhubung ke server SSO.');
        }

        $username = $this->ambilUsername($response->body());
        if (!$username) {
            return $this->gagal('Validasi SSO gagal atau tiket sudah kedaluwarsa.');
        }

        $user = $this->cariAkun($username);
        if (!$user || $user->status_akun !== 'aktif') {
            return $this->gagal("Akun SSO \"{$username}\" belum terdaftar atau tidak aktif di sistem ini.");
        }

        // Buat sesi lokal aplikasi
        Auth::login($user);
        $request->session()->regenerate();
        $request->session()->forget('role_aktif');

        // Satu role -> langsung aktif; lebih dari satu -> dipilih di halaman pilih role
        $roles = $user->pegawai->roles()->pluck('nama_role');
        if ($roles->count() === 1) {
            $request->session()->put('role_aktif', $roles->first());
        }

        return redirect('/select-role');
    }

    // 3. Hapus sesi lokal, lalu keluar dari CAS
    public function logout(Request $request)
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->away($this->server() . '/logout');
    }

    // Baca <cas:user> dari respons XML serviceValidate
    private function ambilUsername(string $xml): ?string
    {
        $doc = @simplexml_load_string($xml, 'SimpleXMLElement', LIBXML_NONET);
        if (!$doc) {
            return null;
        }

        $doc->registerXPathNamespace('cas', 'http://www.yale.edu/tp/cas');
        $hasil = $doc->xpath('//cas:authenticationSuccess/cas:user');

        return $hasil ? trim((string) $hasil[0]) : null;
    }

    // Cocokkan username CAS dengan data lokal: username_sso, lalu NIP, lalu email
    private function cariAkun(string $username): ?User
    {
        $kecil = mb_strtolower($username);

        $user = User::whereRaw('LOWER(username_sso) = ?', [$kecil])->first();
        if ($user) {
            return $user;
        }

        $pegawai = Pegawai::find($username)
            ?? Pegawai::whereRaw('LOWER(email) = ?', [$kecil])->first();

        return $pegawai?->akun;
    }

    private function gagal(string $pesan)
    {
        return redirect('/login?' . http_build_query(['error' => $pesan]));
    }
}