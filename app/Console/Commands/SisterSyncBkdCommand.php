<?php



namespace App\Console\Commands;

use App\Services\SisterClient;
use Illuminate\Console\Command;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

class SisterSyncBkdCommand extends Command
{
    protected $signature = 'sister:sync-bkd
                            {--sdm=* : id_sdm dosen (boleh berulang)}
                            {--semester=20252 : id semester, mis. 20252}';

    protected $description = 'Tarik BKD ajar dan pengajaran SISTER, lalu sinkronkan langsung ke database lokal';

    public function handle(SisterClient $sister): int
    {
        $ids = $this->option('sdm');
        if (empty($ids)) {
            $this->error('Harap masukkan opsi --sdm=ID_SDM (boleh berulang).');
            return self::FAILURE;
        }

        $semester = $this->option('semester');
        $totalSaved = 0;

        try {
            foreach ($ids as $id) {
                $this->info("Menarik data untuk ID SDM: {$id} (Semester: {$semester})...");
                
                $bkd = $sister->bkdAjar($id, $semester);
                $ajar = $sister->pengajaran($id, $semester);

                $this->line("-> Ditemukan " . count($bkd) . " baris BKD, " . count($ajar) . " baris pengajaran.");

                $result = $this->joinData($bkd, $ajar);

                foreach ($result as $row) {
                    $b = $row['bkd'] ?? [];
                    $a = $row['ajar'] ?? [];

                    // Filter wajib: Hanya ambil yang unsur 'ajar' dan status kegiatannya "Beban lebih"
                    if (isset($b['unsur']) && strtolower($b['unsur']) === 'ajar') {
                        $statKegiatan = $b['stat_kegiatan'] ?? null;

                        if (strtolower($statKegiatan) === 'beban lebih') {
                            $sksDiakui = floatval($b['nilai'] ?? 0);
                            $sksMk = floatval($b['beban_sks'] ?? ($a['sks_mata_kuliah'] ?? 0));

                            // Deteksi Team Teaching berdasarkan perbandingan SKS
                            $isTeamTeaching = ($sksDiakui < $sksMk);
                            $porsiMengajar = $isTeamTeaching ? ($sksDiakui / $sksMk) * 100 : 100.00;

                            // Simpan/Update langsung via Query Builder (Aman dari error namespace Model)
                            DB::table('dosen_pengajaran_beban')->updateOrInsert(
                                [
                                    'nidn' => $b['nidn'] ?? null,
                                    'mata_kuliah' => $b['judul_keg'] ?? ($a['mata_kuliah'] ?? null),
                                    'id_smt' => $semester,
                                    'kelas' => $a['kelas'] ?? null,
                                ],
                                [
                                    'id' => $a['id'] ?? (string) Str::uuid(),
                                    'nidn' => $b['nidn'] ?? null,
                                    'id_smt' => $semester,
                                    'kode_mata_kuliah' => $a['kode_mata_kuliah'] ?? null,
                                    'mata_kuliah' => $b['judul_keg'] ?? ($a['mata_kuliah'] ?? null),
                                    'kelas' => $a['kelas'] ?? null,
                                    'nama_program_studi' => $a['nama_program_studi'] ?? null,
                                    'jenjang_pendidikan' => $a['jenjang_pendidikan'] ?? null,
                                    'sks_mata_kuliah' => $sksMk,
                                    'sks_diakui' => $sksDiakui,
                                    'stat_kegiatan' => $statKegiatan,
                                    'tatap_muka_rencana' => 16,
                                    'tatap_muka_realisasi' => $a['tatap_muka_realisasi'] ?? 16,
                                    'is_team_teaching' => $isTeamTeaching ? 1 : 0,
                                    'porsi_mengajar_persen' => $porsiMengajar,
                                    'updated_at' => now(),
                                    'created_at' => now(),
                                ]
                            );

                            $totalSaved++;
                        }
                    }
                }
            }

            $this->info("Sinkronisasi selesai! Total {$totalSaved} data 'Beban lebih' berhasil disimpan ke database.");
            return self::SUCCESS;

        } catch (RuntimeException | ConnectionException $e) {
            $this->error("Terjadi kesalahan: " . $e->getMessage());
            return self::FAILURE;
        }
    }

    private function joinData(array $bkd, array $ajar): array
    {
        $pool = [];
        foreach ($ajar as $a) {
            $pool[$this->key($a['id_katgiat'] ?? '', $a['mata_kuliah'] ?? '')][] = $a;
        }

        $result = [];
        foreach ($bkd as $b) {
            $k = $this->key($b['id_katgiat'] ?? '', $b['judul_keg'] ?? '');

            if (isset($pool[$k]) && count($pool[$k]) > 0) {
                $a = array_shift($pool[$k]);
            } else {
                $a = null;
            }

            $result[] = ['bkd' => $b, 'ajar' => $a];
        }

        return $result;
    }

    private function key(mixed $idKatgiat, mixed $nama): string
    {
        return $idKatgiat . '|' . Str::lower(trim((string) $nama));
    }
}