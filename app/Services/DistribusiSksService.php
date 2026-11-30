<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;

/**
 * Menarik distribusi SKS SATU dosen pada SATU tahun akademik dari Academia dan menyimpannya ke distribusi_sks.
 * Parameter Academia: dosen = id_sdm (sama dengan id_sdm di tabel pegawai), id_tahun_akademik = kode semester (mis. 20261).
 */
class DistribusiSksService
{
    public function __construct(private AcademiaClient $academia)
    {
    }

    /** @return array{status:string,pesan:array,jumlah:int} status: ok | kosong | gagal */
    public function proses(string $idSdm, string $smt, ?string $nip = null): array
    {
        $hasil = ['status' => 'ok', 'pesan' => [], 'jumlah' => 0];
        try {
            $rows = $this->academia->semua('/distribusi-sks-dosen', ['dosen' => $idSdm, 'id_tahun_akademik' => $smt]);
        } catch (\Throwable $e) {
            $hasil['status'] = 'gagal';
            $hasil['pesan'][] = $e->getMessage();

            return $hasil;
        }
        if (!$rows) {
            $hasil['status'] = 'kosong';

            return $hasil;
        }

        $now = now();
        $baris = array_map(fn ($r) => [
            'nip' => $nip, 'id_sdm' => $idSdm, 'id_tahun_akademik' => $smt,
            'id_jurusan' => $r['id_jurusan'] ?? null,
            'nama_jurusan' => $r['nama_jurusan'] ?? null,
            'id_program_studi' => $r['id_program_studi'] ?? null,
            'nama_program_studi' => $r['nama_program_studi'] ?? null,
            'id_jenis_kelas' => $r['id_jenis_kelas'] ?? null,
            'nama_jenis_kelas' => $r['nama_jenis_kelas'] ?? null,
            'nama_kelas' => $r['nama_kelas'] ?? null,
            'id_matkul' => $r['id_matkul'] ?? null,
            'nama_matkul' => $r['nama_matkul'] ?? null,
            'sks' => self::angka($r['sks'] ?? null),
            'metode_pengajaran' => $r['metode_pengajaran'] ?? null,
            'jumlah_dosen' => isset($r['jumlah_dosen']) && is_numeric($r['jumlah_dosen']) ? (int) $r['jumlah_dosen'] : null,
            'wm' => self::angka($r['wm'] ?? 0) ?? 0,
            'kelebihan_sks_100' => self::angka($r['kelebihan_sks_100'] ?? 0) ?? 0,
            'kelebihan_sks_50' => self::angka($r['kelebihan_sks_50'] ?? 0) ?? 0,
            'kelebihan_tidak_dibayar' => self::angka($r['kelebihan_tidak_dibayar'] ?? 0) ?? 0,
            'created_at' => $now, 'updated_at' => $now,
        ], $rows);

        DB::transaction(function () use ($idSdm, $smt, $baris) {
            DB::table('distribusi_sks')->where('id_sdm', $idSdm)->where('id_tahun_akademik', $smt)->delete();
            foreach (array_chunk($baris, 200) as $bagian) {
                DB::table('distribusi_sks')->insert($bagian);
            }
        });
        $hasil['jumlah'] = count($baris);

        return $hasil;
    }

    private static function angka($v): ?float
    {
        return is_numeric($v) ? (float) $v : null;
    }
}