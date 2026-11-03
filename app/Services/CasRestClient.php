<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

/**
 * Klien CAS REST Protocol (/cas/v1/tickets).
 * Dipakai supaya form login tetap di halaman sistem sendiri, sementara
 * username + password diverifikasi oleh CAS PNJ. Password TIDAK disimpan.
 */
class CasRestClient
{
    private function server(): string
    {
        return rtrim(config('services.cas.server'), '/');
    }

    private function http(): PendingRequest
    {
        return Http::withOptions(['verify' => config('services.cas.verify_ssl')])
            ->withHeaders([
                // Beberapa firewall memblokir User-Agent bawaan Guzzle, jadi identitasnya diberi nama sendiri
                'User-Agent' => 'Integrasia/1.0',
                'Accept'     => '*/*',
            ])
            ->timeout(10);
    }

    /**
     * @return array{ok: bool, username?: string, reason?: string, status?: int, detail?: string}
     */
    public function authenticate(string $username, string $password): array
    {
        try {
            $res = $this->http()->asForm()->post($this->server() . '/v1/tickets', [
                'username' => $username,
                'password' => $password,
            ]);
        } catch (ConnectionException $e) {
            // Pesan ini hanya memuat URL dan jenis galat, bukan isi form (tidak ada password)
            Log::warning('CAS REST gagal terhubung: ' . $e->getMessage());

            return ['ok' => false, 'reason' => 'koneksi', 'detail' => $e->getMessage()];
        }

        if ($res->status() === 401) {
            return ['ok' => false, 'reason' => 'kredensial'];
        }
        if ($res->status() !== 201) {
            // Cuplikan isi respons (tidak memuat password) untuk membantu mencari penyebab
            $isi = trim(preg_replace('/\s+/', ' ', strip_tags($res->body())));
            Log::warning("CAS REST status {$res->status()}: " . Str::limit($isi, 1500));

            return ['ok' => false, 'reason' => 'lainnya', 'status' => $res->status(), 'detail' => Str::limit($isi, 300)];
        }

        // 201 = kredensial benar. TGT ada di header Location (atau action form HTML).
        $tgtUrl = $res->header('Location') ?: $this->tgtDariHtml($res->body());
        $tgtUrl = ($tgtUrl && str_starts_with($tgtUrl, $this->server())) ? $tgtUrl : null;

        // Coba ambil username resmi (principal) dari CAS; kalau gagal pakai yang diketik
        $principal = $tgtUrl ? $this->ambilPrincipal($tgtUrl) : null;

        // Sesi CAS tidak dipakai lagi, jadi TGT dihapus
        if ($tgtUrl) {
            $this->hapusTgt($tgtUrl);
        }

        return ['ok' => true, 'username' => $principal ?? $username];
    }

    private function tgtDariHtml(string $html): ?string
    {
        return preg_match('/action="([^"]+)"/', $html, $m) ? html_entity_decode($m[1]) : null;
    }

    // TGT -> service ticket -> serviceValidate. Butuh service yang sudah aktif di CAS.
    private function ambilPrincipal(string $tgtUrl): ?string
    {
        try {
            $service = rtrim(config('services.cas.service'), '/') . '/sso/callback';

            $st = $this->http()->asForm()->post($tgtUrl, ['service' => $service]);
            if (!$st->successful()) {
                return null;
            }

            $val = $this->http()->get($this->server() . '/p3/serviceValidate', [
                'service' => $service,
                'ticket'  => trim($st->body()),
            ]);

            return $this->ambilUsername($val->body());
        } catch (\Throwable $e) {
            return null;
        }
    }

    private function hapusTgt(string $tgtUrl): void
    {
        try {
            $this->http()->timeout(5)->delete($tgtUrl);
        } catch (\Throwable $e) {
            // tidak masalah, TGT akan kedaluwarsa sendiri
        }
    }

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
}