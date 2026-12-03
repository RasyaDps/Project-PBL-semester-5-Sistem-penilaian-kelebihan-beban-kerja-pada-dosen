<?php

namespace App\Services\Bkd;

use Illuminate\Support\Facades\DB;

/**
 * Verifikasi honor oleh Keuangan, per dosen per semester, untuk dua jenis: pengajaran dan non-pengajaran.
 * Status: belum | terverifikasi | ditolak. Yang terverifikasi terkunci; bila honor berubah setelah data
 * ditarik ulang, status dikembalikan ke "belum" (lihat periksaUlang).
 */
class VerifikasiHonor
{
    public const PENGAJARAN = 'pengajaran';
    public const NON_PENGAJARAN = 'non-pengajaran';

    public static function jenisValid(string $jenis): bool
    {
        return in_array($jenis, [self::PENGAJARAN, self::NON_PENGAJARAN], true);
    }

    public static function tabel(string $jenis): string
    {
        return $jenis === self::NON_PENGAJARAN ? 'verifikasi_honor_non_pengajaran' : 'verifikasi_honor';
    }

    /** Apakah ada data honor dosen ini pada semester itu (syarat bisa diverifikasi). */
    public static function adaData(string $jenis, string $idSdm, string $smt): bool
    {
        if ($jenis === self::PENGAJARAN) {
            // pengajaran bersumber dari Academia (distribusi SKS); data SISTER lama (kelas_bkd) tetap dihitung bila ada
            if (DB::table('distribusi_sks')->where('id_sdm', $idSdm)->where('id_tahun_akademik', $smt)->exists()) {
                return true;
            }

            return DB::table('kelas_bkd')->where('id_sdm', $idSdm)->where('id_smt', $smt)->exists();
        }

        return DB::table('kegiatan_non_pengajaran')->where('id_sdm', $idSdm)->where('id_smt', $smt)->exists();
    }

    /** Honor bruto (rupiah bulat) yang sedang tersimpan untuk dosen dan semester itu. */
    public static function bruto(string $jenis, string $idSdm, string $smt): int
    {
        if ($jenis === self::NON_PENGAJARAN) {
            return (int) DB::table('kegiatan_non_pengajaran')->where('id_sdm', $idSdm)->where('id_smt', $smt)
                ->where('status_honor', 'dibayar')->sum('honor');
        }

        // pengajaran: honor bruto dari rekap mingguan Academia; bila belum ada data Academia, pakai data SISTER lama
        $rekap = \App\Services\HonorMingguanService::rekap($idSdm, $smt, (float) config('sister.honor.pph_persen', 12));
        if ($rekap !== null && $rekap['adaSesi']) {
            return (int) round((float) $rekap['total']['bruto']);
        }

        return (int) round((float) DB::table('kelas_bkd')->where('id_sdm', $idSdm)->where('id_smt', $smt)
            ->sum('honor_kelebihan'));
    }

    public static function ambil(string $jenis, string $idSdm, string $smt): ?object
    {
        return DB::table(self::tabel($jenis))->where('id_sdm', $idSdm)->where('id_smt', $smt)->first();
    }

    /**
     * Simpan keputusan Keuangan. Mengembalikan baris terbaru.
     * @param string $status terverifikasi | ditolak
     */
    public static function simpan(string $jenis, string $idSdm, string $smt, string $status, ?string $catatan, string $nipPetugas): object
    {
        $tabel = self::tabel($jenis);
        $sekarang = now();
        $nilai = [
            'status' => $status,
            'catatan' => $catatan !== null && trim($catatan) !== '' ? trim($catatan) : null,
            'diverifikasi_oleh' => $nipPetugas,
            'diverifikasi_pada' => $sekarang,
            'bruto_saat_verifikasi' => $status === 'terverifikasi' ? self::bruto($jenis, $idSdm, $smt) : null,
            'updated_at' => $sekarang,
        ];
        if (DB::table($tabel)->where('id_sdm', $idSdm)->where('id_smt', $smt)->exists()) {
            DB::table($tabel)->where('id_sdm', $idSdm)->where('id_smt', $smt)->update($nilai);
        } else {
            DB::table($tabel)->insert($nilai + ['id_sdm' => $idSdm, 'id_smt' => $smt, 'created_at' => $sekarang]);
        }

        return self::ambil($jenis, $idSdm, $smt);
    }

    /**
     * Dipanggil setelah data dosen ditarik ulang. Bila sudah terverifikasi dan honor bruto berubah,
     * status dikembalikan ke "belum". Tidak pernah melempar galat (jangan sampai menggagalkan sinkronisasi).
     *
     * @return string|null pesan untuk hasil sinkronisasi bila status dikembalikan
     */
    public static function periksaUlang(string $jenis, string $idSdm, string $smt): ?string
    {
        try {
            $v = self::ambil($jenis, $idSdm, $smt);
            if (!$v || $v->status !== 'terverifikasi') {
                return null;
            }
            $sekarang = self::bruto($jenis, $idSdm, $smt);
            $dulu = $v->bruto_saat_verifikasi;
            if ($dulu !== null && (int) $dulu === $sekarang) {
                return null;
            }
            $catatan = $dulu === null
                ? 'Honor dihitung ulang setelah sinkronisasi; mohon diverifikasi ulang.'
                : 'Honor berubah setelah sinkronisasi ulang (Rp ' . number_format((int) $dulu, 0, ',', '.')
                    . ' menjadi Rp ' . number_format($sekarang, 0, ',', '.') . '); mohon diverifikasi ulang.';
            DB::table(self::tabel($jenis))->where('id_sdm', $idSdm)->where('id_smt', $smt)->update([
                'status' => 'belum',
                'catatan' => $catatan,
                'bruto_saat_verifikasi' => null,
                'updated_at' => now(),
            ]);

            return 'Status verifikasi ' . $jenis . ' dikembalikan ke "belum": ' . $catatan;
        } catch (\Throwable $e) {
            return null; // kolom/tabel belum ada (migration belum dijalankan): lewati
        }
    }

    /** Apakah akun ber-role Keuangan (nama role dinormalkan: huruf kecil, tanpa spasi/garis bawah). */
    public static function punyaRoleKeuangan(string $nip): bool
    {
        $roles = DB::table('pegawai_role as pr')->join('roles as r', 'r.id_role', '=', 'pr.id_role')
            ->where('pr.nip', $nip)->pluck('r.nama_role');
        foreach ($roles as $r) {
            if (preg_replace('/[^a-z0-9]/', '', mb_strtolower((string) $r)) === 'keuangan') {
                return true;
            }
        }

        return false;
    }
}