<?php

namespace App\Http\Controllers;

use App\Models\Pegawai;
use App\Models\User;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;

/**
 * KHUSUS DEVELOPMENT: melihat respons mentah CAS tanpa menyentuh login aplikasi.
 * Hanya aktif kalau APP_ENV=local. Hapus sebelum produksi.
 */
class SsoDebugController extends Controller
{
    private function server(): string
    {
        return rtrim(config('services.cas.server'), '/');
    }

    // Service terpisah dari alur login asli (masih cocok dengan serviceId ^http://localhost:8081(/.*)?$)
    private function serviceUrl(): string
    {
        return rtrim(config('services.cas.service'), '/') . '/sso/debug/callback';
    }

    public function login()
    {
        abort_unless(app()->environment('local'), 404);

        return redirect()->away(
            $this->server() . '/login?' . http_build_query(['service' => $this->serviceUrl()])
        );
    }

    public function callback(Request $request)
    {
        abort_unless(app()->environment('local'), 404);

        $ticket = $request->query('ticket');
        if (!$ticket) {
            return response()->json(['error' => 'Tidak ada parameter ticket di URL.'], 400);
        }

        try {
            $response = Http::withOptions(['verify' => config('services.cas.verify_ssl')])
                ->timeout(10)
                ->get($this->server() . '/p3/serviceValidate', [
                    'service' => $this->serviceUrl(),
                    'ticket'  => $ticket,
                ]);
        } catch (ConnectionException $e) {
            return response()->json(['error' => 'Gagal terhubung ke CAS: ' . $e->getMessage()], 502);
        }

        $xml = $response->body();
        $doc = @simplexml_load_string($xml, 'SimpleXMLElement', LIBXML_NONET);

        $username = null;
        $atribut = [];
        $gagal = null;

        if ($doc) {
            $doc->registerXPathNamespace('cas', 'http://www.yale.edu/tp/cas');

            $user = $doc->xpath('//cas:authenticationSuccess/cas:user');
            $username = $user ? trim((string) $user[0]) : null;

            foreach ($doc->xpath('//cas:authenticationSuccess/cas:attributes/*') ?: [] as $node) {
                $atribut[$node->getName()][] = (string) $node;
            }

            $f = $doc->xpath('//cas:authenticationFailure');
            if ($f) {
                $gagal = ['code' => (string) $f[0]['code'], 'pesan' => trim((string) $f[0])];
            }
        }

        // Apakah username ini sudah punya padanan di database lokal?
        $kecil = $username ? mb_strtolower($username) : null;
        $cocok = $username ? [
            'username_sso' => User::whereRaw('LOWER(username_sso) = ?', [$kecil])->exists(),
            'nip'          => Pegawai::whereKey($username)->exists(),
            'email'        => Pegawai::whereRaw('LOWER(email) = ?', [$kecil])->exists(),
        ] : null;

        return response()->json([
            'http_status'      => $response->status(),
            'username_cas'     => $username,
            'atribut'          => $atribut,
            'gagal'            => $gagal,
            'padanan_di_db'    => $cocok,
            'xml_mentah'       => $xml,
        ], 200, [], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}