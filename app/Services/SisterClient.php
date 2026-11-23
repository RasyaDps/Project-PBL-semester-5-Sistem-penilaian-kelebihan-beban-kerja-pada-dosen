<?php

namespace App\Services;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Klien web service SISTER (sandbox). Kredensial hanya dibaca di server dari config/.env.
 */
class SisterClient
{
    private ?string $token = null;

    private function base(): PendingRequest
    {
        return Http::baseUrl(rtrim(config('sister.base_url'), '/'))
            ->withOptions(['verify' => config('sister.verify_ssl')])
            ->acceptJson()
            ->timeout((int) config('sister.timeout', 30));
    }

    private function http(): PendingRequest
    {
        return $this->base()->withToken($this->token());
    }

    private function token(): string
    {
        if ($this->token) {
            return $this->token;
        }

        $res = $this->base()->post('/authorize', [
            'username'    => config('sister.username'),
            'password'    => config('sister.password'),
            'id_pengguna' => config('sister.id_pengguna'),
        ]);

        // Sesuaikan baris ini kalau nama field token di responsmu berbeda
        $token = $res->json('token') ?? $res->json('access_token') ?? $res->json('data.token');

        if (!$res->successful() || !$token) {
            throw new RuntimeException(
                "Gagal mengambil token SISTER ({$res->status()}): " . Str::limit($res->body(), 200)
            );
        }

        return $this->token = $token;
    }

    /** GET dengan pengambilan token otomatis. 404 dianggap "tidak ada data". */
    public function get(string $path, array $query = []): array
    {
        $res = $this->http()->get($path, $query);

        if ($res->status() === 401) {          // token kedaluwarsa: ambil ulang sekali
            $this->token = null;
            $res = $this->http()->get($path, $query);
        }

        if ($res->status() === 404) {
            return [];
        }

        if ($res->failed()) {
            throw new RuntimeException(
                "SISTER GET {$path} gagal ({$res->status()}): " . Str::limit($res->body(), 200)
            );
        }

        return $res->json() ?? [];
    }

    /** Respons berupa daftar: boleh langsung array atau dibungkus {"data": [...]}. */
    private function daftar(string $path, array $query = []): array
    {
        $json = $this->get($path, $query);

        if (array_is_list($json)) {
            return $json;
        }

        return is_array($json['data'] ?? null) ? $json['data'] : [];
    }

    // Path endpoint dibaca dari config/sister.php (activity_path, teaching_path), ada nilai bawaan
    private function path(string $kunci, string $bawaan): string
    {
        $p = config("sister.{$kunci}") ?: $bawaan;

        return '/' . ltrim($p, '/');
    }

    // Kalau path memuat {id_sdm}, id masuk ke path; kalau tidak, dikirim sebagai query
    private function daftarDosen(string $path, string $idSdm, array $query): array
    {
        if (str_contains($path, '{id_sdm}')) {
            return $this->daftar(str_replace('{id_sdm}', $idSdm, $path), $query);
        }

        return $this->daftar($path, ['id_sdm' => $idSdm] + $query);
    }

    // Endpoint 1: BKD ajar yang sudah disetujui asesor
    public function bkdAjar(string $idSdm, string $idSmt): array
    {
        return $this->daftarDosen(
            $this->path('activity_path', '/bkd/ajar/{id_sdm}'),
            $idSdm,
            ['id_smt' => $idSmt]
        );
    }

    // Endpoint 2: daftar pengajaran dosen pada satu semester
    public function pengajaran(string $idSdm, string $idSemester): array
    {
        return $this->daftarDosen(
            $this->path('teaching_path', '/pengajaran'),
            $idSdm,
            ['id_semester' => $idSemester]
        );
    }

    // Endpoint 3: detail satu pengajaran (prodi dan jumlah pertemuan)
    public function detailPengajaran(string $id): array
    {
        // Ambil bagian path sebelum placeholder, mis. /pengajaran/{id_sdm} -> /pengajaran
        $dasar = rtrim(strtok($this->path('teaching_path', '/pengajaran'), '{'), '/');

        $json = $this->get("{$dasar}/{$id}");

        return isset($json['data']) && is_array($json['data']) ? $json['data'] : $json;
    }

        // Pencarian dosen di /referensi/sdm (query: nama / nip, atau kosong = semua)
    public function cariSdm(array $query = []): array
    {
        return $this->daftar($this->path('sdm_path', '/referensi/sdm'), $query);
    }

    // Endpoint 4: laporan akhir BKD per semester (simpulan_asesor, id_jabfung)
    public function laporanAkhirBkd(string $idSdm): array
    {
        return $this->daftarDosen($this->path('laporan_bkd_path', '/bkd/laporan_akhir_bkd'), $idSdm, []);
    }

    // Endpoint 5: referensi jabatan fungsional (id, nama)
    public function referensiJabatanFungsional(): array
    {
        return $this->daftar($this->path('jabfung_ref_path', '/referensi/jabatan_fungsional'));
    }

    // Endpoint 6: riwayat jabatan fungsional dosen
    public function riwayatJabatanFungsional(string $idSdm): array
    {
        return $this->daftarDosen($this->path('jabfung_path', '/jabatan_fungsional'), $idSdm, []);
    }

    // Endpoint 7: riwayat kepangkatan / golongan dosen
    public function riwayatKepangkatan(string $idSdm): array
    {
        return $this->daftarDosen($this->path('kepangkatan_path', '/kepangkatan'), $idSdm, []);
    }
}