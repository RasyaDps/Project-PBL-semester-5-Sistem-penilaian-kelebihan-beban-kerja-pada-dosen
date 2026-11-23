<?php

namespace App\Console\Commands;

use App\Services\SisterClient;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class SyncBkdCommand extends Command
{
    protected $signature = 'sister:sync
                            {--sdm=* : ID SDM dosen (bisa multiple)}
                            {--semester=20252 : Kode semester, misal 20252}';

    protected $description = 'Sinkronisasi pengajaran SISTER (Filter BKD: Beban lebih & Selesai)';

    public function handle(SisterClient $sisterClient): int
    {
        $ids = $this->option('sdm');
        if (empty($ids)) {
            $this->error('Parameter --sdm wajib diisi! Contoh: php artisan sister:sync --sdm=0016118101');
            return self::FAILURE;
        }

        $semester = $this->option('semester');
        $totalSaved = 0;

        foreach ($ids as $idSdm) {
            $this->info("Memproses ID SDM: {$idSdm} (Semester: {$semester})...");

            try {
                // 1. Ambil data BKD Ajar dan Pengajaran
                $listBkdAjar = $sisterClient->bkdAjar($idSdm, $semester);
                $listPengajaran = $sisterClient->pengajaran($idSdm, $semester);

                // Buat mapping data BKD khusus untuk "Beban lebih" dan "Selesai"
                $bkdFilteredMap = [];
                foreach ($listBkdAjar as $itemBkd) {
                    $unsur = strtolower($itemBkd['unsur'] ?? '');
                    $statKegiatan = strtolower($itemBkd['stat_kegiatan'] ?? '');

                    // AMBIL YANG UNSUR AJAR DAN STATUSNYA BEBAN LEBIH ATAU SELESAI
                    if ($unsur === 'ajar' && in_array($statKegiatan, ['beban lebih', 'selesai'])) {
                        $key = Str::lower(trim($itemBkd['judul_keg'] ?? ''));
                        $bkdFilteredMap[$key] = $itemBkd;
                    }
                }

                $savedCount = 0;

                // 2. LOOP UTAMA DARI /pengajaran
                foreach ($listPengajaran as $ajar) {
                    $namaMkAjar = Str::lower(trim($ajar['mata_kuliah'] ?? ''));
                    $idPengajaran = $ajar['id'] ?? null;

                    if (empty($idPengajaran)) {
                        continue;
                    }

                    // Cari apakah mata kuliah pengajaran ini ada padanannya di BKD (Beban Lebih / Selesai)
                    $matchedBkd = null;
                    foreach ($bkdFilteredMap as $bkdKey => $bkdData) {
                        if (str_contains($bkdKey, $namaMkAjar) || str_contains($namaMkAjar, $bkdKey)) {
                            $matchedBkd = $bkdData;
                            break;
                        }
                    }

                    // Jika mata kuliah pengajaran ini tidak memenuhi kriteria filter di atas, lewati!
                    if (!$matchedBkd) {
                        continue;
                    }

                    // 3. Ambil detail pengajaran per ID untuk akurasi data
                    $detailPengajaran = $sisterClient->detailPengajaran($idPengajaran);

                    $sksDiakui = floatval($matchedBkd['nilai'] ?? ($detailPengajaran['sks'] ?? ($ajar['sks'] ?? 0)));
                    $sksMk = floatval($matchedBkd['beban_sks'] ?? ($detailPengajaran['sks_mata_kuliah'] ?? ($ajar['sks_mata_kuliah'] ?? 0)));
                    $tatapMukaRealisasi = intval($detailPengajaran['tatap_muka_realisasi'] ?? ($ajar['tatap_muka_realisasi'] ?? 16));

                    // Logika Team Teaching dengan Keterangan Teks String
                    $isTeamTeachingCheck = ($sksDiakui < $sksMk) || ($tatapMukaRealisasi < 16);
                    $ketTeamTeaching = $isTeamTeachingCheck ? 'Ya (Team Teaching)' : 'Tidak (Mandiri)';
                    $porsiMengajar = $isTeamTeachingCheck ? ($tatapMukaRealisasi / 16) * 100 : 100.00;

                    $kodeMk = $detailPengajaran['kode_mata_kuliah'] ?? ($ajar['kode_mata_kuliah'] ?? null);
                    
                    // Simpan ke database (Pengecekan empty($kodeMk) dihapus agar kelas asli bisa masuk)
                    DB::table('dosen_pengajaran_beban')->updateOrInsert(
                        [
                            'id' => $idPengajaran,
                        ],
                        [
                            'nidn' => $matchedBkd['nidn'] ?? ($ajar['nidn'] ?? $idSdm),
                            'id_smt' => $semester,
                            'kode_mata_kuliah' => $kodeMk,
                            'mata_kuliah' => $ajar['mata_kuliah'] ?? $matchedBkd['judul_keg'],
                            'kelas' => $detailPengajaran['kelas'] ?? ($ajar['kelas'] ?? null),
                            'nama_program_studi' => $detailPengajaran['nama_program_studi'] ?? ($ajar['nama_program_studi'] ?? null),
                            'jenjang_pendidikan' => $detailPengajaran['jenjang_pendidikan'] ?? ($ajar['jenjang_pendidikan'] ?? null),
                            'sks_mata_kuliah' => $sksMk,
                            'sks_diakui' => $sksDiakui,
                            // Simpan status sesuai nama aslinya (entah itu 'Beban lebih' atau 'Selesai')
                            'stat_kegiatan' => $matchedBkd['stat_kegiatan'] ?? null, 
                            'tatap_muka_rencana' => $detailPengajaran['tatap_muka_rencana'] ?? ($ajar['tatap_muka_rencana'] ?? 16),
                            'tatap_muka_realisasi' => $tatapMukaRealisasi,
                            'status_team_teaching' => $ketTeamTeaching,
                            'porsi_mengajar_persen' => $porsiMengajar,
                            'updated_at' => now(),
                            'created_at' => now(),
                        ]
                    );

                    $savedCount++;
                    $totalSaved++;
                }

                $this->info("-> Berhasil sinkronisasi {$savedCount} data pengajaran untuk ID SDM: {$idSdm}");

            } catch (\Exception $e) {
                $this->error("Gagal memproses ID SDM {$idSdm}: " . $e->getMessage());
            }
        }

        $this->info("Selesai! Total data pengajaran ('Beban lebih' & 'Selesai') yang tersimpan: {$totalSaved}");
        return self::SUCCESS;
    }
}