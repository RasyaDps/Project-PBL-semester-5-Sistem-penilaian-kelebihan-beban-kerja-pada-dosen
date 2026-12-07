<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Klien web service Academia. Token tetap dari .env (tidak ada langkah login seperti SISTER).
 * Endpoint berhalaman: parameter page (mulai 1) dan limit (maks 100).
 */
class AcademiaClient
{
    private function http(?string $token = null): PendingRequest
    {
        $base = rtrim((string) config('academia.base_url'), '/');
        $token = $token ?? (string) config('academia.token');
        if ($base === '' || $token === '') {
            throw new RuntimeException('ACADEMIA_BASE_URL atau ACADEMIA_TOKEN belum diisi di file .env.');
        }
        $skema = trim((string) config('academia.auth_scheme'));
        $nilai = $skema === '' ? $token : "$skema $token";

        return Http::baseUrl($base)
            ->withOptions(['verify' => config('academia.verify_ssl')])
            ->withHeaders([(string) config('academia.auth_header', 'Authorization') => $nilai])
            ->acceptJson()
            ->timeout((int) config('academia.timeout', 30));
    }

    /** GET satu halaman. 404 dianggap tidak ada data. */
    public function get(string $path, array $query = [], ?string $prefix = null, ?string $token = null): array
    {
        $prefix = $prefix ?? (string) config('academia.path_prefix');
        $path = rtrim($prefix, '/') . '/' . ltrim($path, '/');
        // galat sementara di sisi server Academia (500/502/503/504) dicoba ulang beberapa kali dengan jeda bertambah
        $maks = max(1, (int) config('academia.coba_ulang', 3));
        for ($i = 1; ; $i++) {
            try {
                $res = $this->http($token)->get($path, $query);
            } catch (\Illuminate\Http\Client\ConnectionException $e) {
                if ($i >= $maks) {
                    throw new RuntimeException("Academia GET {$path} tidak dapat dihubungi: " . Str::limit($e->getMessage(), 150));
                }
                sleep($i);
                continue;
            }
            if (in_array($res->status(), [500, 502, 503, 504], true) && $i < $maks) {
                sleep($i);
                continue;
            }
            break;
        }

        if ($res->status() === 404) {
            return [];
        }
        if ($res->failed()) {
            throw new RuntimeException("Academia GET {$path} gagal ({$res->status()}): " . Str::limit($res->body(), 200));
        }

        return $res->json() ?? [];
    }

    /** GET endpoint modul personalia (/personalia/public/...). Token khusus bila ACADEMIA_PERSONALIA_TOKEN diisi. */
    public function personalia(string $path, array $query = []): array
    {
        $token = (string) config('academia.personalia_token');

        return $this->get($path, $query, (string) config('academia.personalia_prefix'), $token !== '' ? $token : null);
    }

    /** Semua baris sebuah endpoint berhalaman (limit 100 per halaman, maksimal 50 halaman). */
    public function semua(string $path, array $query = []): array
    {
        $out = [];
        for ($hal = 1; $hal <= 50; $hal++) {
            $json = $this->get($path, $query + ['page' => $hal, 'limit' => 100]);
            $baris = self::barisDari($json);
            $out = array_merge($out, $baris);
            if (count($baris) < 100) {
                break;
            }
        }

        return $out;
    }

    /** Respons boleh langsung berupa daftar, atau dibungkus {"data": [...]} / {"data": {"items"|"rows": [...]}}. */
    public static function barisDari(array $json): array
    {
        if (array_is_list($json)) {
            return $json;
        }
        $data = $json['data'] ?? null;
        if (is_array($data)) {
            if (array_is_list($data)) {
                return $data;
            }
            foreach (['items', 'rows', 'data', 'result'] as $k) {
                if (isset($data[$k]) && is_array($data[$k]) && array_is_list($data[$k])) {
                    return $data[$k];
                }
            }
        }

        return [];
    }
}