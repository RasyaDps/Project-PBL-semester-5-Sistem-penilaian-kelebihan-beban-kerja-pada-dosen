<?php

namespace App\Services;

use App\Services\Bkd\PenentuStatusKelas;
use Carbon\Carbon;
use InvalidArgumentException;

/**
 * Menarik profil dosen dari SISTER untuk form Tambah Pengguna, TANPA acuan semester:
 *  - jabatan fungsional dan golongan = yang tanggal_mulai-nya paling baru
 *  - tugas tambahan = yang tanggal_mulai_tugas-nya paling baru, walau sudah lewat
 *  - kelompok = usulan resolver (DS bila tugas sudah selesai atau tidak ada), bisa diedit di web
 *
 * Kunci pencarian: nama dan/atau NIP.
 */
class PegawaiSisterService
{
    public function __construct(
        private SisterClient $client,
        private KelompokDosenResolver $resolver,
    ) {}

    /** @return array<int, array<string, mixed>> */
    public function cari(?string $nama = null, ?string $nip = null): array
    {
        $nama = filled($nama) ? trim($nama) : null;
        $nip = filled($nip) ? trim($nip) : null;
        if (!$nama && !$nip) {
            throw new InvalidArgumentException('Isi nama atau NIP untuk pencarian.');
        }

        $query = array_filter([
            config('sister.sdm_query.nama', 'nama') => $nama,
            config('sister.sdm_query.nip', 'nip') => $nip,
        ]);

        $daftar = $this->daftar($this->client->get($this->path('sdm_path'), $query));

        return array_map(fn (array $sdm) => $this->profil($sdm), $daftar);
    }

    private function profil(array $sdm): array
    {
        $idSdm = $sdm['id_sdm'] ?? null;
        $peringatan = [];

        $ambil = function (string $kunci) use ($idSdm, &$peringatan): array {
            if (!$idSdm) {
                return [];
            }
            try {
                return $this->riwayat($kunci, $idSdm);
            } catch (\RuntimeException $e) {
                $peringatan[] = "{$kunci}: " . $e->getMessage();

                return [];
            }
        };
        if (!$idSdm) {
            $peringatan[] = 'id_sdm kosong, jabatan/golongan/tugas tidak bisa diambil.';
        }

        $jabfung = $this->terbaru($ambil('jabfung_path'), 'tanggal_mulai');
        $pangkat = $this->terbaru($ambil('kepangkatan_path'), 'tanggal_mulai');
        $tugas = $this->terbaru($ambil('tugas_tambahan_path'), 'tanggal_mulai_tugas');

        $mulai = $this->tanggal($tugas['tanggal_mulai_tugas'] ?? null);
        $selesai = $this->tanggal($tugas['tanggal_selesai_tugas'] ?? null);
        $berjalan = $tugas !== null && ($selesai === null || $selesai->gte(Carbon::today()));

        // tugas yang sudah selesai tidak dihitung sebagai tugas aktif: usulan kelompok = DS
        $hasil = $this->resolver->tentukan($tugas['jenis_tugas'] ?? null, $berjalan);

        $jab = isset($jabfung['jabatan_fungsional']) ? PenentuStatusKelas::bersihkanJabfung($jabfung['jabatan_fungsional']) : null;
        $gol = !empty($pangkat['pangkat_golongan']) ? PenentuStatusKelas::formatGolongan($pangkat['pangkat_golongan']) : null;

        return [
            'id_sdm' => $idSdm,
            'nip' => $sdm['nip'] ?? null,
            'nama' => $sdm['nama_sdm'] ?? null,
            'nidn' => $sdm['nidn'] ?? null,
            'nuptk' => $sdm['nuptk'] ?? null,
            'status_pegawai' => $sdm['nama_status_pegawai'] ?? null,
            'jenis_sdm' => $sdm['jenis_sdm'] ?? null,
            'jabatan_fungsional' => $jab,
            'golongan' => $gol,
            'jafung_label' => trim(($jab ?? '') . ' ' . ($gol ?? '')) ?: null,
            'tugas_tambahan' => $tugas['jenis_tugas'] ?? null,
            'unit_kerja' => $tugas['unit_kerja'] ?? null,
            'tugas_mulai' => $mulai?->toDateString(),
            'tugas_selesai' => $selesai?->toDateString(),
            'tugas_masih_berjalan' => $berjalan,
            'kelompok_usulan' => $hasil['kelompok'],
            'status_pemetaan' => $hasil['pemetaan'],
            'peringatan' => $peringatan,
        ];
    }

    private function riwayat(string $kunciPath, string $idSdm): array
    {
        $path = $this->path($kunciPath);
        if (str_contains($path, '{id_sdm}')) {
            return $this->daftar($this->client->get(str_replace('{id_sdm}', $idSdm, $path)));
        }

        return $this->daftar($this->client->get($path, ['id_sdm' => $idSdm]));
    }

    /** Entri dengan tanggal terbaru. Entri tanpa tanggal diurutkan paling akhir. */
    private function terbaru(array $rows, string $kolomTanggal): ?array
    {
        $kandidat = [];
        foreach ($rows as $row) {
            if (is_array($row)) {
                $kandidat[] = [$this->tanggal($row[$kolomTanggal] ?? null), $row];
            }
        }
        usort(
            $kandidat,
            fn ($a, $b) => ($b[0]?->getTimestamp() ?? PHP_INT_MIN) <=> ($a[0]?->getTimestamp() ?? PHP_INT_MIN)
        );

        return $kandidat[0][1] ?? null;
    }

    private function daftar(array $json): array
    {
        if (array_is_list($json)) {
            return $json;
        }

        return is_array($json['data'] ?? null) ? $json['data'] : [];
    }

    private function path(string $kunci): string
    {
        return '/' . ltrim((string) config("sister.{$kunci}"), '/');
    }

    private function tanggal(mixed $nilai): ?Carbon
    {
        if (!is_string($nilai) || trim($nilai) === '') {
            return null;
        }
        $nilai = trim($nilai);
        foreach (['Y-m-d', 'Y-m-d H:i:s', 'd-m-Y', 'd/m/Y'] as $format) {
            try {
                return Carbon::createFromFormat('!' . $format, $nilai);
            } catch (\Throwable) {
                // coba format berikutnya
            }
        }
        try {
            return Carbon::parse($nilai);
        } catch (\Throwable) {
            return null;
        }
    }
}