<?php

namespace App\Console\Commands;

use App\Services\Bkd\VerifikasiHonor;
use App\Services\HonorMingguanService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Hitung ulang honor pengajaran dari data yang SUDAH ADA di database (distribusi_sks, tarif_honor, banding SISTER),
 * lalu simpan ke honor_pengajaran. Tidak menarik apa pun dari Academia / SISTER.
 *
 *   php artisan honor:hitung-ulang 20251            (semua dosen yang punya distribusi di semester itu)
 *   php artisan honor:hitung-ulang 20251 --nip=198004082015041001
 *
 * Dipakai untuk: mengisi awal setelah migrasi, atau setelah tarif_honor berubah.
 * Dosen yang sudah terverifikasi dan honornya berubah dikembalikan ke "belum" (periksa ulang otomatis).
 */
class HitungUlangHonorPengajaran extends Command
{
    protected $signature = 'honor:hitung-ulang {smt : kode semester, mis. 20251} {--nip= : hanya satu dosen}';

    protected $description = 'Hitung ulang dan simpan honor pengajaran dari data lokal (tanpa menarik dari Academia)';

    public function handle(): int
    {
        $smt = (string) $this->argument('smt');
        $q = DB::table('distribusi_sks as d')->where('d.id_tahun_akademik', $smt);
        if ($nip = $this->option('nip')) {
            $q->join('pegawai as p', 'p.id_sdm', '=', 'd.id_sdm')->where('p.nip', $nip);
        }
        $daftar = $q->distinct()->pluck('d.id_sdm');
        if ($daftar->isEmpty()) {
            $this->warn('Tidak ada distribusi SKS untuk kriteria itu.');

            return self::SUCCESS;
        }

        $ok = 0;
        $kembali = 0;
        foreach ($daftar as $idSdm) {
            if (!HonorMingguanService::simpanHasil((string) $idSdm, $smt)) {
                continue;
            }
            $ok++;
            if (VerifikasiHonor::periksaUlang('pengajaran', (string) $idSdm, $smt)) {
                $kembali++;
            }
        }
        $this->info("Honor tersimpan untuk $ok dosen (semester $smt)." . ($kembali ? " $kembali verifikasi dikembalikan ke \"belum\" karena honor berubah." : ''));

        return self::SUCCESS;
    }
}
