<?php

namespace App\Console\Commands;

use App\Services\DosenPenyimpananService;
use App\Services\SisterSdmService;
use Illuminate\Console\Command;

/**
 * Contoh:
 *   php artisan sister:cek-dosen --nip=198501012010011001
 *   php artisan sister:cek-dosen --nama="Budi"
 *   php artisan sister:cek-dosen --nip=198501012010011001 --json
 *   php artisan sister:cek-dosen --nip=198501012010011001 --simpan
 *   php artisan sister:cek-dosen --nip=198501012010011001 --simpan --role=Pimpinan
 */
class SisterCekDosen extends Command
{
    protected $signature = 'sister:cek-dosen
        {--nama= : Cari berdasarkan nama}
        {--nip= : Cari berdasarkan NIP}
        {--json : Tampilkan hasil lengkap sebagai JSON}
        {--simpan : Simpan hasil ke database (role Dosen dipasang otomatis)}
        {--role=* : Role tambahan saat --simpan, mis. --role=Pimpinan (boleh diulang)}';

    protected $description = 'Tarik data dosen dari SISTER, tentukan kelompok DS/DT, dan (opsional) simpan ke database';

    public function handle(SisterSdmService $service, DosenPenyimpananService $penyimpan): int
    {
        try {
            $hasil = $service->cariDosen($this->option('nama'), $this->option('nip'));
        } catch (\Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        if (!$hasil) {
            $this->warn('Tidak ada data yang cocok.');

            return self::SUCCESS;
        }

        if ($this->option('json')) {
            $this->line(json_encode($hasil, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        } else {
            $this->info('Semester acuan: ' . config('sister.semester.nama'));

            $this->table(
                ['NIP', 'Nama', 'Status', 'Jabfung', 'Golongan', 'Tugas tambahan', 'Kelompok', 'Pemetaan'],
                array_map(fn ($d) => [
                    $d['nip'],
                    $d['nama'],
                    $d['status_pegawai'],
                    $d['jabatan_fungsional'],
                    $d['golongan'],
                    $d['jenis_tugas'] . ($d['lebih_dari_satu_tugas'] ? ' (+lainnya)' : ''),
                    $d['kelompok'] ?? '-',
                    $d['status_pemetaan'],
                ], $hasil)
            );

            foreach ($hasil as $d) {
                foreach ($d['peringatan'] as $p) {
                    $this->warn("[{$d['nip']}] {$p}");
                }
            }
        }

        if (!$this->option('simpan')) {
            return self::SUCCESS;
        }

        return $this->simpan($hasil, $penyimpan);
    }

    private function simpan(array $hasil, DosenPenyimpananService $penyimpan): int
    {
        $namaRole = array_merge(['Dosen'], (array) $this->option('role'));

        try {
            $idRole = array_values($penyimpan->idRole($namaRole));
        } catch (\Throwable $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $baris  = [];
        $jumlah = ['tersimpan' => 0, 'dilewati' => 0, 'gagal' => 0];

        foreach ($hasil as $d) {
            [$status, $ket] = $penyimpan->simpan($d, $idRole);
            $jumlah[$status]++;
            $baris[] = [$d['nip'] ?? '-', $d['nama'] ?? '-', $status, $ket];
        }

        $this->newLine();
        $this->info('Hasil penyimpanan (role: ' . implode(', ', array_unique($namaRole)) . ')');
        $this->table(['NIP', 'Nama', 'Hasil', 'Keterangan'], $baris);
        $this->line("Tersimpan: {$jumlah['tersimpan']}, dilewati: {$jumlah['dilewati']}, gagal: {$jumlah['gagal']}");

        return $jumlah['gagal'] > 0 ? self::FAILURE : self::SUCCESS;
    }
}