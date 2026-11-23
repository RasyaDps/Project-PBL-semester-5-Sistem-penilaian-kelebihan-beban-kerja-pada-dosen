<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Hanya MEMBACA tabel (dosen_semester, kelas_bkd, dosen_tetap, dosen_partime). Tidak memanggil SISTER.
 *  - tanpa --nip/--id-sdm : ringkasan semua dosen yang punya kelas_bkd pada semester itu
 *  - dengan --nip/--id-sdm: rincian satu dosen sampai honor
 */
class LihatHonorKelas extends Command
{
    protected $signature = 'sister:honor-lihat
        {smt : Kode semester SISTER, mis. 20252}
        {--nip= : NIP dosen}
        {--id-sdm= : id_sdm dosen}';

    protected $description = 'Lihat hasil status kelas dan perhitungan honor kelebihan SKS dari tabel kelas_bkd';

    public function handle(): int
    {
        $smt = (string) $this->argument('smt');
        $idSdm = $this->option('id-sdm');
        $nip = $this->option('nip');

        if ($nip && !$idSdm) {
            $idSdm = DB::table('dosen_semester')->where('nip', $nip)->value('id_sdm')
                ?: DB::table('pegawai')->where('nip', $nip)->value('id_sdm');
            if (!$idSdm) {
                $this->error("NIP $nip tidak ditemukan di dosen_semester maupun pegawai.");
                return 1;
            }
        }

        return $idSdm ? $this->rincian($idSdm, $smt) : $this->ringkasan($smt);
    }

    private function ringkasan(string $smt): int
    {
        $ids = DB::table('kelas_bkd')->where('id_smt', $smt)->distinct()->pluck('id_sdm');
        if ($ids->isEmpty()) {
            $this->warn("Belum ada data kelas_bkd untuk semester $smt. Jalankan sister:kelas-bkd dulu.");
            return 0;
        }

        $baris = [];
        $total = 0;
        foreach ($ids as $id) {
            $k = DB::table('kelas_bkd')->where('id_sdm', $id)->where('id_smt', $smt)->get();
            $ds = DB::table('dosen_semester')->where('id_sdm', $id)->where('id_smt', $smt)->first();
            $honor = $k->sum('honor_kelebihan');
            $total += $honor;
            $baris[] = [
                $k->first()->nama_sdm ?: ($ds->nama ?? $id),
                $ds->kelompok ?? '-',
                $this->jenisDosen($ds->nip ?? null),
                $k->where('status_hasil', 'Selesai')->sum('sks'),
                $k->where('status_hasil', 'Beban lebih')->sum('sks'),
                $k->where('status_hasil', 'Perlu cek manual')->count(),
                $k->contains(fn ($x) => $x->honor_kelebihan !== null) ? $this->rp($honor) : '-',
                $k->pluck('catatan_honor')->filter()->first() ?: '',
            ];
        }
        $this->table(['dosen', 'kelompok', 'jenis', 'sks selesai', 'sks beban lebih', 'cek manual', 'honor', 'catatan'], $baris);
        $this->line('Total honor kelebihan semester ' . $smt . ': ' . $this->rp($total));
        return 0;
    }

    private function rincian(string $idSdm, string $smt): int
    {
        $kelas = DB::table('kelas_bkd')->where('id_sdm', $idSdm)->where('id_smt', $smt)
            ->orderBy('mata_kuliah')->orderBy('kelas')->get();
        if ($kelas->isEmpty()) {
            $this->warn("Tidak ada data kelas_bkd untuk id_sdm $idSdm semester $smt.");
            return 0;
        }
        $ds = DB::table('dosen_semester')->where('id_sdm', $idSdm)->where('id_smt', $smt)->first();
        $nip = $ds->nip ?? null;
        $jenis = $this->jenisDosen($nip);

        $this->info('DOSEN');
        $this->table([], [
            ['Nama', $kelas->first()->nama_sdm ?: ($ds->nama ?? '-')],
            ['NIP / id_sdm', ($nip ?: '-') . ' / ' . $idSdm],
            ['Jenis dosen', $jenis],
            ['Semester', $smt . ($kelas->first()->semester ? ' (' . $kelas->first()->semester . ')' : '')],
            ['Jabatan fungsional', $ds->jabatan_fungsional ?? '-'],
            ['Golongan', $ds->golongan ?? '-'],
            ['Tugas tambahan', $ds->jenis_tugas ?? '(tidak ada)'],
            ['Kelompok', ($ds->kelompok ?? '-') . '  (wajib ' . ($ds->sks_wajib ?? '?') . ', maks ' . ($ds->sks_maks ?? '?') . ')'],
        ]);

        $this->info('KELAS');
        $this->table(
            ['mata_kuliah', 'kelas', 'jenis', 'sks', 'status', 'tarif', 'sks 100%', 'sks 50%', 'tdk dibayar', 'honor', 'catatan'],
            $kelas->map(fn ($k) => [
                $k->mata_kuliah, $k->kelas, $k->jenis_kelas, $k->sks, $k->status_hasil,
                $k->tarif_honor !== null ? $this->rp($k->tarif_honor) : '-',
                $k->sks_dibayar_100 ?? '-', $k->sks_dibayar_50 ?? '-', $k->sks_tidak_dibayar ?? '-',
                $k->honor_kelebihan !== null ? $this->rp($k->honor_kelebihan) : '-',
                trim(($k->catatan ?? '') . ' ' . ($k->catatan_honor ?? '')),
            ])->all()
        );

        // Mata kuliah yang BKD-nya campuran (ada Selesai dan Beban lebih): tampilkan perbandingan tarif antar kelas
        $campuran = $kelas->where('status_bkd', 'Campuran')->groupBy(fn ($k) => $k->kode_mata_kuliah ?: $k->mata_kuliah);
        if ($campuran->isNotEmpty()) {
            $this->info('PERBANDINGAN TARIF (mata kuliah dengan status BKD campuran)');
            foreach ($campuran as $rows) {
                $pertama = $rows->first();
                $this->line($pertama->mata_kuliah . ' | BKD: ' . $pertama->bkd_selesai . ' baris Selesai, '
                    . $pertama->bkd_beban_lebih . ' baris Beban lebih | tarif dicari dengan: '
                    . ($pertama->jabatan_fungsional ?: '-') . ' / ' . ($pertama->golongan ?: '-'));
                $this->table(
                    ['kelas', 'jenis kelas', 'tarif (tarif_honor)', 'hasil'],
                    $rows->sortByDesc('tarif_honor')->map(fn ($k) => [
                        $k->kelas, $k->jenis_kelas,
                        $k->tarif_honor !== null ? $this->rp($k->tarif_honor) : '-',
                        $k->status_hasil . ($k->status_hasil === 'Beban lebih' ? '  (tarif tertinggi dipilih)' : ''),
                    ])->values()->all()
                );
                if ($rows->pluck('tarif_honor')->unique()->count() === 1 && $rows->first()->tarif_honor !== null) {
                    $this->line('Tarif semua kelas sama, jadi kelas Beban lebih dipilih berdasarkan urutan nama kelas.');
                }
            }
        }

        $selesai = (float) $kelas->where('status_hasil', 'Selesai')->sum('sks');
        $lebih = $kelas->where('status_hasil', 'Beban lebih');
        $sksLebih = (float) $lebih->sum('sks');
        $s100 = (float) $kelas->sum('sks_dibayar_100');
        $s50 = (float) $kelas->sum('sks_dibayar_50');
        $tdk = (float) $kelas->sum('sks_tidak_dibayar');
        $honor = (float) $kelas->sum('honor_kelebihan');

        $this->info('RINGKASAN');
        $this->line("SKS Selesai (masuk SKS wajib) : $selesai");
        $this->line("SKS Beban lebih               : $sksLebih");
        if (isset($ds->sks_wajib, $ds->sks_maks)) {
            $w = (int) $ds->sks_wajib;
            $m = (int) $ds->sks_maks;
            $this->line('Pita 100% : SKS ke-' . ($w + 1) . ' s.d. ' . $m . '   |   Pita 50% : SKS ke-' . ($m + 1) . ' s.d. ' . ($m + 4));
        }
        $this->line("Dibayar 100% = $s100 SKS, 50% = $s50 SKS, tidak dibayar = $tdk SKS");

        $hitung = $lebih->contains(fn ($k) => $k->honor_kelebihan !== null);
        if ($hitung) {
            if (abs(($s100 + $s50 + $tdk) - $sksLebih) > 0.001) {
                $this->warn('Periksa: SKS 100% + 50% + tidak dibayar (' . ($s100 + $s50 + $tdk) . ") tidak sama dengan SKS Beban lebih ($sksLebih).");
            }
            $this->info('TOTAL HONOR KELEBIHAN: ' . $this->rp($honor));
        } else {
            $alasan = $kelas->pluck('catatan_honor')->filter()->first();
            $this->warn('Honor belum dihitung' . ($alasan ? ": $alasan" : '.'));
        }
        return 0;
    }

    private function jenisDosen(?string $nip): string
    {
        if (!$nip) {
            return 'tidak dikenal';
        }
        if (DB::table('dosen_tetap')->where('nip', $nip)->exists()) {
            return 'tetap';
        }
        return DB::table('dosen_partime')->where('nip', $nip)->exists() ? 'part-time' : 'tidak dikenal';
    }

    private function rp($angka): string
    {
        return 'Rp ' . number_format((float) $angka, 0, ',', '.');
    }
}