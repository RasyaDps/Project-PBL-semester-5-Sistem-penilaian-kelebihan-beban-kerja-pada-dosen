<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Menyimpan hasil SisterSdmService ke database, satu transaksi per dosen:
 *  - pegawai            : upsert per NIP (email tidak disentuh)
 *  - pegawai_role       : MENAMBAH role saja, role lain tidak pernah dihapus
 *  - dosen_tetap/partime: berdasarkan nama_status_pegawai
 *  - dosen_semester     : snapshot kelompok DS/DT per semester
 */
class DosenPenyimpananService
{
    /** Pola status pegawai. Yang tidak cocok keduanya tidak dimasukkan ke tabel dosen_*. */
    private const POLA_TETAP   = '/\bpns\b|\bcpns\b|\bpppk\b|pegawai negeri sipil|perjanjian kerja/';
    private const POLA_PARTIME = '/ppnpn|non asn|nonasn|honorer|kontrak|paruh|tidak tetap|luar biasa|part\s?time/';

    /**
     * Ambil id role berdasarkan nama. Gagal jika ada yang belum ada (RoleSeeder belum jalan).
     *
     * @param  string[]  $namaRole
     * @return array<string,int>  nama_role => id_role
     */
    public function idRole(array $namaRole): array
    {
        $namaRole = array_values(array_unique($namaRole));

        $ada = DB::table('roles')->whereIn('nama_role', $namaRole)->pluck('id_role', 'nama_role')->all();

        $hilang = array_diff($namaRole, array_keys($ada));
        if ($hilang) {
            throw new RuntimeException(
                'Role belum ada di tabel roles (jalankan RoleSeeder): ' . implode(', ', $hilang)
            );
        }

        return $ada;
    }

    /**
     * @param  array  $d       satu elemen hasil SisterSdmService::cariDosen()
     * @param  int[]  $idRole  id_role yang dipasang (bersifat menambah)
     * @return array{0: string, 1: string}  [hasil, keterangan]
     */
    public function simpan(array $d, array $idRole): array
    {
        if (blank($d['id_sdm'] ?? null)) {
            return ['dilewati', 'id_sdm kosong'];
        }

                if (blank($d['id_smt'] ?? null)) {
            return ['gagal', 'SISTER_SMT_ID belum diisi di .env (kode semester acuan, mis. 20261)'];
        }

        $jenisSdm = $d['jenis_sdm'] ?? null;
        if (filled($jenisSdm) && !str_contains(mb_strtolower($jenisSdm), 'dosen')) {
            return ['dilewati', "bukan dosen (jenis_sdm: {$jenisSdm})"];
        }

        $catatan = [];

        try {
            DB::transaction(function () use ($d, $idRole, &$catatan) {
                $now = now();
                $nip = $d['nip'] ?? null;

                $this->simpanSnapshot($d, $now);

                if (blank($nip)) {
                    $catatan[] = 'NIP kosong: hanya masuk dosen_semester';

                    return;
                }

                $this->simpanPegawai($d, $now);

                foreach ($idRole as $id) {
                    DB::table('pegawai_role')->insertOrIgnore(['nip' => $nip, 'id_role' => $id]);
                }

                $tipe = $this->tipePegawai($d['status_pegawai'] ?? null);

                if ($tipe === 'tetap') {
                    DB::table('dosen_tetap')->upsert(
                        [[
                            'nip'                => $nip,
                            'golongan'           => $d['golongan'] ?? null,
                            'jabatan_fungsional' => $d['jabatan_fungsional'] ?? null,
                            'created_at'         => $now,
                            'updated_at'         => $now,
                        ]],
                        ['nip'],
                        ['golongan', 'jabatan_fungsional', 'updated_at']
                    );
                } elseif ($tipe === 'partime') {
                    // tarif_kontrak & tanggal_expired diisi manual, jadi tidak ditimpa
                    DB::table('dosen_partime')->insertOrIgnore([
                        'nip' => $nip, 'created_at' => $now, 'updated_at' => $now,
                    ]);
                } else {
                    $status = $d['status_pegawai'] ?? '(kosong)';
                    $catatan[] = "status \"{$status}\" tidak dikenali: tidak masuk dosen_tetap/dosen_partime";
                }
            });
        } catch (\Throwable $e) {
            return ['gagal', $e->getMessage()];
        }

        return ['tersimpan', implode('; ', $catatan)];
    }

    // ------------------------------------------------------------------

    private function simpanPegawai(array $d, $now): void
    {
        DB::table('pegawai')->upsert(
            [[
                'nip'                 => $d['nip'],
                'id_sdm'              => $d['id_sdm'],
                'nama_pegawai'        => $d['nama'],
                'nidn'                => $d['nidn'] ?? null,
                'nuptk'               => $d['nuptk'] ?? null,
                'nama_status_pegawai' => $d['status_pegawai'] ?? null,
                'jenis_sdm'           => $d['jenis_sdm'] ?? null,
                'created_at'          => $now,
                'updated_at'          => $now,
            ]],
            ['nip'],
            ['id_sdm', 'nama_pegawai', 'nidn', 'nuptk', 'nama_status_pegawai', 'jenis_sdm', 'updated_at']
        );
    }

    private function simpanSnapshot(array $d, $now): void
    {
        $baris = [
            'id_sdm'                => $d['id_sdm'],
            'id_smt'                => $d['id_smt'],
            'semester'              => $d['semester_acuan'],
            'nip'                   => $d['nip'] ?? null,
            'nama'                  => $d['nama'],
            'nidn'                  => $d['nidn'] ?? null,
            'nuptk'                 => $d['nuptk'] ?? null,
            'status_pegawai'        => $d['status_pegawai'] ?? null,
            'jenis_sdm'             => $d['jenis_sdm'] ?? null,
            'jabatan_fungsional'    => $d['jabatan_fungsional'] ?? null,
            'golongan'              => $d['golongan'] ?? null,
            'jenis_tugas'           => $d['jenis_tugas'] ?? null,
            'unit_kerja'            => $d['unit_kerja'] ?? null,
            'tugas_mulai'           => $d['tugas_mulai'] ?? null,
            'tugas_selesai'         => $d['tugas_selesai'] ?? null,
            'jumlah_tugas_aktif'    => $d['jumlah_tugas_aktif'] ?? 0,
            'lebih_dari_satu_tugas' => (bool) ($d['lebih_dari_satu_tugas'] ?? false),
            'kelompok'              => $d['kelompok'] ?? null,
            'status_pemetaan'       => $d['status_pemetaan'],
            'sks_wajib'             => $d['sks_wajib'] ?? null,
            'sks_maks'              => $d['sks_maks'] ?? null,
            'peringatan'            => json_encode($d['peringatan'] ?? [], JSON_UNESCAPED_UNICODE),
            'ditarik_pada'          => $now,
            'created_at'            => $now,
            'updated_at'            => $now,
        ];

        $perbarui = array_values(array_diff(array_keys($baris), ['id_sdm', 'id_smt', 'created_at']));

        DB::table('dosen_semester')->upsert([$baris], ['id_sdm', 'id_smt'], $perbarui);
    }

    /** 'tetap' (PNS/PPPK), 'partime' (Non ASN), atau null bila tidak dikenali. */
    private function tipePegawai(?string $status): ?string
    {
        $status = mb_strtolower(trim((string) $status));

        if ($status === '') {
            return null;
        }
        if (preg_match(self::POLA_PARTIME, $status)) {
            return 'partime';
        }
        if (preg_match(self::POLA_TETAP, $status)) {
            return 'tetap';
        }

        return null;
    }
}