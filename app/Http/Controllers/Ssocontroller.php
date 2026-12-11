<?php

namespace App\Http\Controllers;

use App\Models\Akun;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Login lewat SSO PNJ (CAS OIDC, authorization code), dimulai dari halaman login web ini.
 *   GET /auth/sso       -> mengarahkan pengguna ke halaman login CAS
 *   GET /auth/callback  -> CAS mengembalikan pengguna + kode; ditukar token, identitas dicocokkan ke tabel akun,
 *                          sesi (guard "akun") dibuat, lalu pengguna kembali ke /login?sso=ok
 * Route ada di routes/web.php (di LUAR prefix api, tanpa auth). Kegagalan kembali ke /login?sso_error=pesan.
 */
class SsoController extends Controller
{
    public function mulai(Request $request): RedirectResponse
    {
        if (!config('sso.enabled') || !config('sso.client_id')) {
            return $this->gagal('Login SSO belum dikonfigurasi (SSO_CLIENT_ID kosong).');
        }
        // Cookie tidak dibagi antar-host (localhost, 127.0.0.1, dan nama virtual host dianggap berbeda).
        // CAS selalu mengembalikan browser ke host pada SSO_REDIRECT_URI, jadi alur harus dimulai di host yang sama;
        // kalau tidak, cookie "sso_bind" tidak terbaca saat callback dan login ditolak. Pindahkan dulu ke host itu.
        if ($pindah = $this->urlHostCallback($request)) {
            return redirect()->away($pindah);
        }
        try {
            $ep = $this->endpoint();
        } catch (\Throwable $e) {
            Log::warning('SSO: gagal membaca konfigurasi CAS: ' . $e->getMessage());

            return $this->gagal('Server SSO tidak dapat dihubungi. Pastikan terhubung ke jaringan kampus.');
        }
        $nonce = Str::random(40);
        // PKCE (S256): wajib di PNJ ID seperti pada contoh resmi pnj-id-example
        $verifier = rtrim(strtr(base64_encode(random_bytes(48)), '+/', '-_'), '=');
        $tantangan = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');
        // Tanpa bergantung pada sesi (sesi file bisa saling menimpa saat ada request paralel):
        // nonce + verifier dibawa di dalam state yang DIENKRIPSI, dan state diikat ke browser lewat cookie pendek "sso_bind".
        $ikat = Str::random(40);
        $state = Crypt::encryptString(json_encode([
            'b' => hash('sha256', $ikat), 'n' => $nonce, 'v' => $verifier, 't' => time(),
        ]));

        $query = http_build_query([
            'response_type' => 'code',
            'client_id' => config('sso.client_id'),
            'redirect_uri' => config('sso.redirect_uri'),
            'scope' => config('sso.scope'),
            'state' => $state,
            'nonce' => $nonce,
            'code_challenge' => $tantangan,
            'code_challenge_method' => 'S256',
        ]);

        return redirect()->away($ep['authorize'] . (str_contains($ep['authorize'], '?') ? '&' : '?') . $query)
            ->withCookie(cookie('sso_bind', $ikat, 15, '/', null, $request->isSecure(), true, false, 'lax'));
    }

    public function callback(Request $request): RedirectResponse
    {
        $stateKembali = (string) $request->query('state', '');
        $simpan = $this->bacaState($request, $stateKembali);
        Log::info('SSO callback', [
            'punya_cookie_sesi' => $request->hasCookie(config('session.cookie')),
            'punya_cookie_ikat' => $request->hasCookie('sso_bind'),
            'state_cocok' => (bool) $simpan,
        ]);
        if ($request->query('error')) {
            return $this->gagal('SSO menolak permintaan: ' . $request->query('error_description', $request->query('error')));
        }
        if (!$simpan) {
            if (!$request->hasCookie('sso_bind')) {
                $host = parse_url((string) config('sso.redirect_uri'), PHP_URL_HOST) ?: $request->getHost();

                return $this->gagal('Cookie login SSO tidak terbaca. Buka aplikasi lewat alamat ' . $host
                    . ' (sama dengan alamat callback SSO), bukan lewat alamat lain, lalu ulangi login.');
            }

            return $this->gagal('Sesi login SSO tidak valid atau kedaluwarsa. Silakan ulangi dari halaman login.');
        }
        $kode = (string) $request->query('code', '');
        if ($kode === '') {
            return $this->gagal('SSO tidak mengirim kode otorisasi.');
        }

        try {
            $ep = $this->endpoint();
            $token = $this->tukarKode($ep['token'], $kode, (string) ($simpan['verifier'] ?? ''));
            $klaim = $this->kumpulkanKlaim($ep, $token, (string) $simpan['nonce']);
        } catch (\RuntimeException $e) {
            return $this->gagal($e->getMessage());
        } catch (\Throwable $e) {
            Log::warning('SSO: ' . $e->getMessage());

            return $this->gagal('Gagal menghubungi server SSO. Coba lagi.');
        }

        $akun = $this->cariAkun($klaim);
        if (!$akun) {
            // nilai klaim hanya ke log server; ke layar hanya NAMA klaim (untuk menyetel SSO_CLAIM_IDENTITAS)
            Log::warning('SSO: tidak ada akun yang cocok. Klaim diterima: ' . json_encode($klaim));

            return $this->gagal('Akun SSO Anda belum terdaftar di sistem ini. Hubungi administrator. (klaim: ' . implode(', ', array_keys($klaim)) . ')');
        }
        if ($akun->status_akun !== 'aktif') {
            return $this->gagal('Akun tidak aktif. Hubungi administrator.');
        }
        $adaRole = DB::table('pegawai_role')->where('nip', $akun->nip)->exists();
        if (!$adaRole) {
            return $this->gagal('Akun ini belum memiliki role. Hubungi administrator.');
        }

        Auth::guard('akun')->login($akun);
        $request->session()->regenerate();
        $request->session()->put('login_sso', true); // supaya logout juga mengakhiri sesi CAS
        DB::table('akun')->where('nip', $akun->nip)->update(['terakhir_login' => now()]);

        return redirect('/login?sso=ok');
    }

    /** Membuka state terenkripsi dan memastikannya milik browser ini (cookie sso_bind) serta belum kedaluwarsa (15 menit). */
    private function bacaState(Request $request, string $state): ?array
    {
        if ($state === '') {
            return null;
        }
        try {
            $d = json_decode(Crypt::decryptString($state), true);
        } catch (\Throwable $e) {
            return null;
        }
        $ikat = (string) $request->cookie('sso_bind', '');
        if (!is_array($d) || $ikat === '' || !hash_equals((string) ($d['b'] ?? ''), hash('sha256', $ikat))
            || (time() - (int) ($d['t'] ?? 0)) > 900) {
            return null;
        }

        return ['state' => $state, 'nonce' => (string) $d['n'], 'verifier' => (string) $d['v']];
    }

    // ------------------------------------------------------------------ bagian dalam

    /**
     * Bila host permintaan berbeda dari host SSO_REDIRECT_URI, kembalikan URL yang sama di host callback
     * (skema dan port mengikuti redirect_uri); bila sudah sama, null. Port tidak dibandingkan karena cookie tidak
     * membedakan port. Parameter sso_host mencegah pengalihan berulang bila host tetap tidak cocok (mis. di balik proxy).
     */
    private function urlHostCallback(Request $request): ?string
    {
        $tujuan = parse_url((string) config('sso.redirect_uri'));
        $hostTujuan = strtolower((string) ($tujuan['host'] ?? ''));
        if ($hostTujuan === '' || strtolower($request->getHost()) === $hostTujuan || $request->query('sso_host')) {
            return null;
        }
        $dasar = ($tujuan['scheme'] ?? 'http') . '://' . $hostTujuan . (isset($tujuan['port']) ? ':' . $tujuan['port'] : '');
        $query = $request->query() + ['sso_host' => 1];

        return $dasar . $request->getPathInfo() . '?' . http_build_query($query);
    }

    private function gagal(string $pesan): RedirectResponse
    {
        return redirect('/login?' . http_build_query(['sso_error' => $pesan]));
    }

    private function http()
    {
        return Http::timeout((int) config('sso.timeout', 20))->withOptions(['verify' => (bool) config('sso.verify_ssl', true)])->acceptJson();
    }

    /** @return array{authorize:string,token:string,userinfo:string} dari env, atau discovery OIDC CAS, atau bawaan CAS */
    public function endpoint(): array
    {
        $a = config('sso.authorize_url');
        $t = config('sso.token_url');
        $u = config('sso.userinfo_url');
        if ($a && $t && $u) {
            return ['authorize' => $a, 'token' => $t, 'userinfo' => $u];
        }
        $disc = config('sso.discovery_url') ?: config('sso.cas_base') . '/oidc/.well-known/openid-configuration';
        $d = Cache::remember('sso.discovery.' . md5($disc), 3600, function () use ($disc) {
            $r = $this->http()->get($disc);
            if (!$r->ok() || !is_array($r->json())) {
                throw new \RuntimeException('Discovery SSO gagal (' . $r->status() . ')');
            }

            return $r->json();
        });
        $base = config('sso.cas_base') . '/oidc';

        return [
            'authorize' => $a ?: ($d['authorization_endpoint'] ?? $base . '/authorize'),
            'token' => $t ?: ($d['token_endpoint'] ?? $base . '/token'),
            'userinfo' => $u ?: ($d['userinfo_endpoint'] ?? $base . '/profile'),
        ];
    }

    private function tukarKode(string $url, string $kode, string $verifier = ''): array
    {
        $form = ['grant_type' => 'authorization_code', 'code' => $kode, 'redirect_uri' => config('sso.redirect_uri')];
        if ($verifier !== '') {
            $form['code_verifier'] = $verifier;
        }
        $req = $this->http()->asForm();
        if (config('sso.token_auth') === 'post') {
            $form += ['client_id' => config('sso.client_id'), 'client_secret' => config('sso.client_secret')];
        } else {
            $req = $req->withBasicAuth((string) config('sso.client_id'), (string) config('sso.client_secret'));
            $form['client_id'] = config('sso.client_id');
        }
        $r = $req->post($url, $form);
        if (!$r->ok() || empty($r->json('access_token'))) {
            Log::warning('SSO: tukar kode gagal (' . $r->status() . '): ' . mb_substr($r->body(), 0, 300));
            throw new \RuntimeException('SSO menolak kode login (' . $r->status() . '). Ulangi dari halaman login.');
        }

        return $r->json();
    }

    private function kumpulkanKlaim(array $ep, array $token, string $nonce): array
    {
        $klaim = [];
        if (!empty($token['id_token'])) {
            $id = self::bacaJwt((string) $token['id_token']);
            $aud = (array) ($id['aud'] ?? []);
            if ($aud && !in_array(config('sso.client_id'), $aud, true)) {
                throw new \RuntimeException('Token SSO bukan untuk aplikasi ini.');
            }
            if (isset($id['nonce']) && !hash_equals($nonce, (string) $id['nonce'])) {
                throw new \RuntimeException('Token SSO tidak cocok dengan permintaan login (nonce).');
            }
            $klaim = $id;
        }
        $r = $this->http()->withToken($token['access_token'])->get($ep['userinfo']);
        if ($r->ok() && is_array($r->json())) {
            $p = $r->json();
            // CAS lama membungkus atribut di "attributes"
            if (isset($p['attributes']) && is_array($p['attributes'])) {
                $p += self::ratakan($p['attributes']);
            }
            $klaim = $p + $klaim;
        }
        if (!$klaim) {
            throw new \RuntimeException('SSO tidak mengembalikan data pengguna.');
        }

        return $klaim;
    }

    /** Klaim bernilai satu (atau daftar berisi satu) -> string; yang lain diabaikan. */
    public static function ratakan(array $a): array
    {
        $out = [];
        foreach ($a as $k => $v) {
            $out[$k] = is_array($v) ? ($v[0] ?? null) : $v;
        }

        return $out;
    }

    /** Isi (payload) JWT tanpa verifikasi tanda tangan: token diterima langsung dari endpoint token lewat TLS. */
    public static function bacaJwt(string $jwt): array
    {
        $bagian = explode('.', $jwt);
        if (count($bagian) < 2) {
            return [];
        }
        $j = base64_decode(strtr($bagian[1], '-_', '+/') . str_repeat('=', (4 - strlen($bagian[1]) % 4) % 4), true);
        $d = $j ? json_decode($j, true) : null;

        return is_array($d) ? $d : [];
    }

    /** Nilai-nilai identitas yang dicoba, berurutan sesuai config('sso.klaim_identitas'). */
    public static function kandidat(array $klaim, array $nama): array
    {
        $out = [];
        foreach ($nama as $n) {
            $v = $klaim[$n] ?? null;
            if (is_array($v)) {
                $v = $v[0] ?? null;
            }
            $v = is_scalar($v) ? trim((string) $v) : '';
            if ($v !== '' && !in_array($v, $out, true)) {
                $out[] = $v;
            }
        }

        return $out;
    }

    private function cariAkun(array $klaim): ?Akun
    {
        foreach (self::kandidat($klaim, (array) config('sso.klaim_identitas')) as $v) {
            $akun = Akun::where('nip', $v)->orWhereRaw('LOWER(username_sso) = ?', [mb_strtolower($v)])->first();
            if ($akun) {
                return $akun;
            }
        }

        return null;
    }
}