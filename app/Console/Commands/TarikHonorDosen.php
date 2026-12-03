<?php

namespace App\Console\Commands;

use App\Services\AcademiaClient;
use App\Services\DistribusiSksService;
use App\Services\HonorMingguanService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Tarik data pengajaran SATU dosen dari Academia (distribusi SKS + kelas kuliah + jadwal), lalu tampilkan rekap mingguannya.
 *
 *   php artisan honor:tarik 198004082015041001 20251
 *   php artisan honor:tarik 198004082015041001 20251 --rekap     (hanya tampilkan rekap, tanpa menarik)
 */
class TarikHonorDosen extends Command
{
    protected $signature = 'honor:tarik {nip : NIP dosen} {smt : kode semester, mis. 20251} {--rekap : hanya tampilkan rekap dari data tersimpan}';

    protected $description = 'Tarik distribusi SKS + jadwal pengajaran satu dosen dari Academia';

    public function handle(AcademiaClient $academia): int
    {
        $nip = (string) $this->argument('nip');
        $smt = (string) $this->argument('smt');
        $p = DB::table('pegawai')->where('nip', $nip)->first(['nip', 'id_sdm', 'nama_pegawai']);
        if (!$p) {
            $this->error("NIP $nip tidak ada di tabel pegawai.");

            return self::FAILURE;
        }
        if (!$p->id_sdm) {
            $this->error("{$p->nama_pegawai}: id_sdm kosong di data pegawai.");

            return self::FAILURE;
        }
        $this->info("{$p->nama_pegawai} (id_sdm {$p->id_sdm}) semester $smt");

        if (!$this->option('rekap')) {
            @set_time_limit(0);
            $d = (new DistribusiSksService($academia))->proses($p->id_sdm, $smt, $p->nip);
            $this->line("Distribusi SKS: {$d['status']}, {$d['jumlah']} kelas");
            foreach ($d['pesan'] as $m) {
                $this->warn("  - $m");
            }
            if ($d['status'] !== 'ok') {
                return self::FAILURE;
            }
            $m = (new HonorMingguanService($academia))->proses($p->id_sdm, $smt, $p->nip);
            $this->line("Jadwal: {$m['status']}, {$m['kelas']} kelas cocok, {$m['sesi']} sesi");
            foreach ($m['pesan'] as $x) {
                $this->warn("  - $x");
            }
            if ($m['status'] === 'gagal') {
                return self::FAILURE;
            }
        }

        $r = HonorMingguanService::rekap($p->id_sdm, $smt, (float) config('sister.honor.pph_persen', 12));
        if (!$r) {
            $this->warn('Belum ada data distribusi SKS.');

            return self::SUCCESS;
        }
        $this->line("Jenis: {$r['jenis']}, kelompok: " . ($r['kelompok'] ?? '-') . ", jabfung: " . ($r['jabatanFungsional'] ?? '-') . ", golongan: " . ($r['golongan'] ?? '-'));
        $this->line('Minggu 1 mulai: ' . ($r['tanggalMulai'] ?? '-'));
        $this->table(['Minggu', 'Tanggal', 'SKS', 'Bruto', 'Pajak', 'Netto'], array_map(fn ($w) => [
            $w['minggu'], $w['tglAwal'] . ' s/d ' . $w['tglAkhir'], $w['totalSks'], $w['bruto'], $w['pph'], $w['netto'],
        ], $r['minggu']));
        $t = $r['total'];
        $this->info("Total {$t['jumlahMinggu']} minggu: bruto {$t['bruto']}, pajak {$t['pph']}, netto {$t['netto']}");

        return self::SUCCESS;
    }
}