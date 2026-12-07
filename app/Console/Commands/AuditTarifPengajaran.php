<?php

namespace App\Console\Commands;

use App\Services\Bkd\HonorKelasService;
use App\Services\Bkd\PenentuStatusKelas;
use App\Support\SemesterHelper;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

/**
 * Memeriksa apakah setiap baris distribusi SKS pada satu semester menemukan tarif di tabel tarif_honor,
 * dengan aturan pencocokan yang SAMA seperti perhitungan honor mingguan (jenis kelas + jabatan/golongan dosen).
 * Hanya membaca database. Ringkasan per jenis kelas, lalu daftar baris yang tarifnya tidak ketemu / ganda.
 */
class AuditTarifPengajaran extends Command
{
    protected $signature = 'honor:audit-tarif {smt : Kode semester, mis. 20252} {--detail : tampilkan semua baris bermasalah}';

    protected $description = 'Audit kecocokan distribusi SKS dengan tarif honor (reguler, pascasarjana, kerja sama)';

    public function handle(): int
    {
        $smt = (string) $this->argument('smt');
        if (!SemesterHelper::valid($smt)) {
            $this->error('Kode semester tidak valid.');

            return self::FAILURE;
        }

        $this->info('Jenis kelas di tarif_honor (kedaluwarsa tidak dihitung):');
        $tarifJenis = DB::table('tarif_honor')->selectRaw('jenis_kelas, jenis, count(*) as n, count(distinct pt_kerjasama) as pt')
            ->where(fn ($q) => $q->whereNull('tanggal_expired')->orWhere('tanggal_expired', '>=', date('Y-m-d')))
            ->groupBy('jenis_kelas', 'jenis')->orderBy('jenis_kelas')->get();
        $this->table(['jenis_kelas', 'jenis', 'jml tarif', 'jml mitra (pt)'], $tarifJenis->map(fn ($r) => [$r->jenis_kelas, $r->jenis, $r->n, $r->pt])->all());

        $indeks = HonorKelasService::muatTarif();
        $baris = DB::table('distribusi_sks as d')
            ->leftJoin('pegawai as p', 'p.nip', '=', 'd.nip')
            ->where('d.id_tahun_akademik', $smt)
            ->get(['d.id_sdm', 'd.nip', 'd.nama_jenis_kelas', 'd.id_jenis_kelas', 'd.nama_jurusan', 'd.nama_matkul', 'd.nama_kelas', 'd.nama_program_studi',
                'p.nama_pegawai', 'p.jabatan_fungsional', 'p.golongan', 'p.tipe_dosen']);
        if ($baris->isEmpty()) {
            $this->warn("Belum ada distribusi SKS untuk semester $smt.");

            return self::SUCCESS;
        }

        $ringkas = [];
        $masalah = [];
        foreach ($baris as $r) {
            $jk = PenentuStatusKelas::barisPascasarjana($r) ? 'Pascasarjana (dari jurusan/prodi)' : (string) ($r->nama_jenis_kelas ?: 'Reguler');
            $k = &$ringkas[$jk];
            $k = $k ?? ['baris' => 0, 'ok' => 0, 'tanpa_jabfung' => 0, 'tidak_ada' => 0, 'ganda' => 0];
            $k['baris']++;
            if (!$r->jabatan_fungsional) {
                $k['tanpa_jabfung']++;
                $masalah[] = [$jk, $r->nama_pegawai ?: $r->id_sdm, '-', 'jabatan fungsional pegawai kosong'];
                unset($k);
                continue;
            }
            [$tarif, $cat] = PenentuStatusKelas::cariTarifDistribusi($indeks, $r, $r->jabatan_fungsional, $r->golongan);
            if ($tarif !== null) {
                $k['ok']++;
            } elseif ($cat && str_starts_with($cat, 'tarif ganda')) {
                $k['ganda']++;
                $masalah[] = [$jk, $r->nama_pegawai ?: $r->id_sdm, trim($r->jabatan_fungsional . ' ' . $r->golongan), $cat];
            } else {
                $k['tidak_ada']++;
                $masalah[] = [$jk, $r->nama_pegawai ?: $r->id_sdm, trim($r->jabatan_fungsional . ' ' . $r->golongan), $cat];
            }
            unset($k);
        }

        $this->newLine();
        $this->info("Hasil pencocokan distribusi SKS semester $smt:");
        ksort($ringkas);
        $this->table(['jenis kelas (distribusi)', 'baris', 'tarif ketemu', 'tarif tidak ada', 'tarif ganda', 'tanpa jabfung'],
            array_map(fn ($jk, $v) => [$jk, $v['baris'], $v['ok'], $v['tidak_ada'], $v['ganda'], $v['tanpa_jabfung']], array_keys($ringkas), $ringkas));

        $punyaTarif = array_flip(array_map(fn ($r) => PenentuStatusKelas::kunciKelas($r->jenis_kelas), $tarifJenis->all()));
        foreach (array_keys($ringkas) as $jk) {
            if (!str_starts_with($jk, 'Pascasarjana (') && !isset($punyaTarif[PenentuStatusKelas::kunciKelas($jk)])) {
                $this->warn("Jenis kelas \"$jk\" ada di distribusi tetapi TIDAK ADA di tarif_honor (nama harus sama persis).");
            }
        }
        foreach ($tarifJenis as $t) {
            if ((int) $t->pt > 1) {
                $this->warn("Jenis kelas \"{$t->jenis_kelas}\" punya {$t->pt} mitra berbeda; distribusi SKS tidak membawa nama mitra, sehingga tarif beda-mitra bisa terbaca ganda.");
            }
        }

        if ($masalah) {
            $uniq = [];
            foreach ($masalah as $m) {
                $uniq[implode('|', $m)] = $m;
            }
            $uniq = array_values($uniq);
            $this->newLine();
            $this->warn(count($uniq) . ' kombinasi bermasalah' . ($this->option('detail') ? ':' : ' (tampil 25 pertama, pakai --detail untuk semua):'));
            $this->table(['jenis kelas', 'dosen', 'jabfung/golongan', 'keterangan'], $this->option('detail') ? $uniq : array_slice($uniq, 0, 25));
        } else {
            $this->info('Semua baris menemukan tarif.');
        }

        return self::SUCCESS;
    }
}