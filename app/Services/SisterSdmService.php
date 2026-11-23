<?php

namespace App\Services;

use Carbon\Carbon;
use InvalidArgumentException;
use RuntimeException;

/**
 * Menarik data dosen dari SISTER lalu menentukan kelompok DS / DT-1 / DT-2 / DT-3.
 *
 * Alur per dosen:
 *  1. /referensi/sdm         -> id_sdm, nama_sdm, nidn, nip, nuptk, nama_status_pegawai, jenis_sdm
 *  2. /jabatan_fungsional    -> jabatan_fungsional dengan tanggal_mulai terbaru (<= awal semester)
 *  3. /kepangkatan           -> pangkat_golongan dengan tanggal_mulai terbaru (<= awal semester)
 *  4. /tugas_tambahan        -> jenis_tugas & unit_kerja yang aktif pada semester acuan
 *
 * Data kosong dari SISTER disimpan apa adanya sebagai null.
 */
class SisterSdmService
{
    public function __construct(
        private SisterClient $client,
        private KelompokDosenResolver $resolver,
    ) {}

    /**
     * Cari berdasarkan nama atau NIP (salah satu atau keduanya).
     *
     * @return array<int, array<string, mixed>>
     */
    public function cariDosen(?string $nama = null, ?string $nip = null): array
    {
        $nama = filled($nama) ? trim($nama) : null;
        $nip  = filled($nip) ? trim($nip) : null;

        if (!$nama && !$nip) {
            throw new InvalidArgumentException('Isi nama atau NIP untuk pencarian.');
        }

        $query = array_filter([
            config('sister.sdm_query.nama', 'nama') => $nama,
            config('sister.sdm_query.nip', 'nip')   => $nip,
        ]);

        $daftar = $this->daftar($this->client->get($this->path('sdm_path'), $query));

        return array_map(fn (array $sdm) => $this->susunProfil($sdm), $daftar);
    }

    // ------------------------------------------------------------------

    private function susunProfil(array $sdm): array
    {
        $idSdm      = $sdm['id_sdm'] ?? null;
        $peringatan = [];
        $mulaiSmt   = $this->mulaiSemester();
        $selesaiSmt = $this->selesaiSemester();

        // Satu endpoint gagal tidak boleh menggagalkan seluruh baris: catat sebagai peringatan.
        $ambil = function (string $kunci) use ($idSdm, &$peringatan): array {
            if (!$idSdm) {
                return [];
            }
            try {
                return $this->riwayat($kunci, $idSdm);
            } catch (RuntimeException $e) {
                $peringatan[] = "{$kunci}: " . $e->getMessage();

                return [];
            }
        };

        if (!$idSdm) {
            $peringatan[] = 'id_sdm kosong, data jabatan/golongan/tugas tidak bisa diambil.';
        }

        $jabfung    = $this->terbaru($ambil('jabfung_path'), 'tanggal_mulai', $mulaiSmt);
        $golongan   = $this->terbaru($ambil('kepangkatan_path'), 'tanggal_mulai', $mulaiSmt);
        $tugasAktif = $this->tugasAktif($ambil('tugas_tambahan_path'), $mulaiSmt, $selesaiSmt);

        // Jika ada lebih dari satu tugas aktif, dipakai yang tanggal_mulai_tugas-nya paling baru.
        $tugas = $tugasAktif[0] ?? null;
        $hasil = $this->resolver->tentukan($tugas['jenis_tugas'] ?? null, $tugas !== null);

        return [
            'id_sdm'              => $idSdm,
            'nip'                 => $sdm['nip'] ?? null,
            'nama'                => $sdm['nama_sdm'] ?? null,
            'nidn'                => $sdm['nidn'] ?? null,
            'nuptk'               => $sdm['nuptk'] ?? null,
            'status_pegawai'      => $sdm['nama_status_pegawai'] ?? null,
            'jenis_sdm'           => $sdm['jenis_sdm'] ?? null,

            'jabatan_fungsional'  => $jabfung['jabatan_fungsional'] ?? null,
            'golongan'            => $golongan['pangkat_golongan'] ?? null,

            'jenis_tugas'         => $tugas['jenis_tugas'] ?? null,
            'unit_kerja'          => $tugas['unit_kerja'] ?? null,
            'tugas_mulai'         => $tugas['tanggal_mulai_tugas'] ?? null,
            'tugas_selesai'       => $tugas['tanggal_selesai_tugas'] ?? null,
            'jumlah_tugas_aktif'  => count($tugasAktif),
            'lebih_dari_satu_tugas' => count($tugasAktif) > 1,

            'kelompok'            => $hasil['kelompok'],      // DS | DT-1 | DT-2 | DT-3 | null
            'status_pemetaan'     => $hasil['pemetaan'],      // tanpa_tugas | dikenali | belum_terpetakan
            'sks_wajib'           => $hasil['sks_wajib'],
            'sks_maks'            => $hasil['sks_maks'],

            'semester_acuan'      => config('sister.semester.nama'),
            'id_smt'              => config('sister.semester.id_smt'),
            'peringatan'          => $peringatan,
        ];
    }

    /** Ambil riwayat (array) dari satu endpoint berdasarkan id_sdm. */
    private function riwayat(string $kunciPath, string $idSdm): array
    {
        $path = $this->path($kunciPath);

        if (str_contains($path, '{id_sdm}')) {
            return $this->daftar($this->client->get(str_replace('{id_sdm}', $idSdm, $path)));
        }

        return $this->daftar($this->client->get($path, ['id_sdm' => $idSdm]));
    }

    /**
     * Pilih satu entri: tanggal_mulai terbaru yang tidak melewati tanggal acuan.
     * Entri tanpa tanggal tetap jadi kandidat, tetapi diurutkan paling akhir.
     */
    private function terbaru(array $rows, string $kolomTanggal, Carbon $acuan): ?array
    {
        $kandidat = [];

        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $tgl = $this->tanggal($row[$kolomTanggal] ?? null);
            if ($tgl === null || $tgl->lte($acuan)) {
                $kandidat[] = [$tgl, $row];
            }
        }

        usort(
            $kandidat,
            fn ($a, $b) => ($b[0]?->getTimestamp() ?? PHP_INT_MIN) <=> ($a[0]?->getTimestamp() ?? PHP_INT_MIN)
        );

        return $kandidat[0][1] ?? null;
    }

    /**
     * Tugas tambahan yang periodenya beririsan dengan semester acuan, diurutkan dari
     * tanggal_mulai_tugas terbaru. Tanggal selesai kosong dianggap masih berjalan.
     */
    private function tugasAktif(array $rows, Carbon $mulaiSmt, Carbon $selesaiSmt): array
    {
        $aktif = [];

        foreach ($rows as $row) {
            if (!is_array($row)) {
                continue;
            }
            $mulai   = $this->tanggal($row['tanggal_mulai_tugas'] ?? null);
            $selesai = $this->tanggal($row['tanggal_selesai_tugas'] ?? null);

            $mulaiOk   = $mulai === null || $mulai->lte($selesaiSmt);
            $selesaiOk = $selesai === null || $selesai->gte($mulaiSmt);

            if ($mulaiOk && $selesaiOk) {
                $aktif[] = [$mulai, $row];
            }
        }

        usort(
            $aktif,
            fn ($a, $b) => ($b[0]?->getTimestamp() ?? PHP_INT_MIN) <=> ($a[0]?->getTimestamp() ?? PHP_INT_MIN)
        );

        return array_map(fn ($x) => $x[1], $aktif);
    }

    /** Respons daftar: array langsung atau dibungkus {"data": [...]}. */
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

    private function mulaiSemester(): Carbon
    {
        return Carbon::parse(config('sister.semester.mulai'))->startOfDay();
    }

    private function selesaiSemester(): Carbon
    {
        return Carbon::parse(config('sister.semester.selesai'))->endOfDay();
    }

    /** Parse tanggal dari SISTER yang formatnya belum pasti; gagal -> null. */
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