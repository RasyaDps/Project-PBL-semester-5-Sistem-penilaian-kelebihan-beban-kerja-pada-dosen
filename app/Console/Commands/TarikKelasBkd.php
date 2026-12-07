<?php

namespace App\Console\Commands;

use App\Services\Bkd\HonorKelasService;
use App\Services\Bkd\PenghitungHonor;
use App\Services\SisterClient;
use App\Support\SemesterHelper;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class TarikKelasBkd extends Command
{
    protected $signature = 'sister:kelas-bkd
        {smt : Kode semester SISTER, mis. 20252}
        {--nip= : NIP dosen}
        {--id-sdm= : id_sdm dosen (kalau sudah tahu, melewati pencarian)}
        {--kelompok= : DS, DT-1, DT-2 atau DT-3. Kalau kosong diambil dari data pegawai (pegawai.kelompok_dosen)}';

    protected $description = 'Tarik kelas pengajaran BKD satu dosen pada satu semester, tentukan status, hitung honor, simpan ke kelas_bkd';

    public function handle(SisterClient $sister): int
    {
        $smt = (string) $this->argument('smt');
        if (!SemesterHelper::valid($smt)) {
            $this->error('Format semester harus seperti 20251 (ganjil) atau 20252 (genap).');
            return 1;
        }
        $kelompok = $this->option('kelompok');
        if ($kelompok && !isset(PenghitungHonor::SKS_KELOMPOK[$kelompok])) {
            $this->error('--kelompok harus salah satu dari DS, DT-1, DT-2, DT-3.');
            return 1;
        }

        // 1) cari id_sdm: data pegawai dulu; kalau tidak ada, SISTER
        $idSdm = $this->option('id-sdm');
        $nip = $this->option('nip');
        if (!$idSdm && !$nip) {
            $this->error('Isi --nip atau --id-sdm.');
            return 1;
        }
        $nama = null;
        $pegawai = DB::table('pegawai')->where($idSdm ? 'id_sdm' : 'nip', $idSdm ?: $nip)->first(['nip', 'id_sdm', 'nama_pegawai']);
        if ($pegawai && $pegawai->id_sdm) {
            $idSdm = $pegawai->id_sdm;
            $nip = $nip ?: $pegawai->nip;
            $nama = $pegawai->nama_pegawai;
            $this->line("Dosen ada di data pegawai: $nama ($idSdm).");
        } elseif ($idSdm) {
            $this->warn('id_sdm tidak ada di data pegawai; tetap ditarik dari SISTER.');
        } else {
            $cari = $sister->cariSdm([config('sister.sdm_query.nip', 'nip') => $nip]);
            if (count($cari) !== 1) {
                $this->error('Dosen dengan NIP itu ditemukan ' . count($cari) . ' kali di SISTER. Pakai --id-sdm.');
                return 1;
            }
            $idSdm = $cari[0]['id_sdm'];
            $nama = $cari[0]['nama_sdm'] ?? null;
            $this->warn("Dosen tidak ada di data pegawai; id_sdm dari SISTER: $idSdm. Honor hanya dihitung untuk dosen tetap.");
        }

        // 2) proses
        $tarif = HonorKelasService::muatTarif();
        $this->line('Tarif dimuat: ' . count($tarif) . ' kombinasi jenis kelas x jabatan/golongan');
        $hasil = (new HonorKelasService($sister))->proses($idSdm, $smt, $nip, $nama, $tarif ?: null, $kelompok);

        foreach ($hasil['pesan'] as $p) {
            $this->warn($p);
        }
        if ($hasil['status'] === 'gagal') {
            $this->error('Proses gagal; tabel kelas_bkd tidak diubah.');
            return 1;
        }
        if ($hasil['status'] === 'kosong') {
            $this->warn('Tidak ada kelas yang ditarik; tabel kelas_bkd tidak diubah.');
            return 0;
        }

        $this->table(
            ['mata_kuliah', 'kelas', 'sks', 'status', 'dosen', 'tatap', 'tarif', 'sks 100%', 'sks 50%', 'tdk dibayar', 'subtotal', 'catatan'],
            array_map(function ($b) {
                return [$b['mata_kuliah'], $b['kelas'], $b['sks'], $b['status_hasil'], $b['jumlah_dosen'], $b['tatap_muka_realisasi'],
                    $b['tarif_honor'], $b['sks_dibayar_100'], $b['sks_dibayar_50'], $b['sks_tidak_dibayar'],
                    $b['honor_kelebihan'], trim(($b['catatan'] ?? '') . ' ' . ($b['catatan_honor'] ?? ''))];
            }, $hasil['baris'])
        );
        if ($hasil['honor'] !== null) {
            $pajak = PenghitungHonor::pajak((float) $hasil['honor'], (float) config('sister.honor.pph_persen', 12));
            $this->line('Honor bruto : Rp ' . number_format($pajak['bruto'], 0, ',', '.'));
            $this->line('PPh ' . config('sister.honor.pph_persen', 12) . '%     : Rp ' . number_format($pajak['pph'], 0, ',', '.'));
            $this->line('Honor netto : Rp ' . number_format($pajak['netto'], 0, ',', '.'));
        }
        $this->info($hasil['kelas'] . " kelas disimpan ke kelas_bkd (id_sdm $idSdm, semester $smt).");
        return 0;
    }
}