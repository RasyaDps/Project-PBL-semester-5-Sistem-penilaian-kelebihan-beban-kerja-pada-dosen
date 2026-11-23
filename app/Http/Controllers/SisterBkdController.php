<?php

namespace App\Http\Controllers;

use App\Services\SisterClient;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SisterBkdController extends Controller
{
    protected SisterClient $sisterClient;

    // Inject SisterClient melalui Constructor
    public function __construct(SisterClient $sisterClient)
    {
        $this->sisterClient = $sisterClient;
    }

    public function syncDataAjar(Request $request)
    {
        // Anda bisa menerima parameter id_sdm dan semester dari request atau env
        // Contoh mengambil dari parameter atau default
        $idSdm = $request->input('id_sdm', env('SISTER_DEFAULT_ID_SDM')); 
        $semester = $request->input('semester', '20252'); // Contoh id_smt Genap 2025/2026

        if (! $idSdm) {
            return response()->json([
                'status' => 'error',
                'message' => 'Parameter id_sdm diperlukan.'
            ], 400);
        }

        try {
            // 1. Ambil data BKD Ajar menggunakan SisterClient yang sudah dibuat
            $listBkdAjar = $this->sisterClient->bkdAjar($idSdm, $semester);
            $savedCount = 0;

            foreach ($listBkdAjar as $itemBkd) {
                // Pastikan unsur adalah 'ajar' dan status kegiatannya adalah "Beban lebih"
                if (isset($itemBkd['unsur']) && strtolower($itemBkd['unsur']) === 'ajar') {
                    
                    $sksDiakui = floatval($itemBkd['nilai'] ?? 0); // SKS diakui dosen
                    $sksMk = floatval($itemBkd['beban_sks'] ?? 0); // Bobot asli MK
                    
                    // Logika deteksi Team Teaching berdasarkan perbandingan SKS
                    $isTeamTeaching = ($sksDiakui < $sksMk);
                    $porsiMengajar = $isTeamTeaching ? ($sksDiakui / $sksMk) * 100 : 100.00;

                    // Simpan atau update ke database lokal
                    DB::table('dosen_pengajaran_beban')->updateOrInsert(
                        [
                            'nidn' => $itemBkd['nidn'] ?? null,
                            'mata_kuliah' => $itemBkd['judul_keg'] ?? null,
                            'id_smt' => $itemBkd['id_smt'] ?? $semester
                        ],
                        [
                            'nidn' => $itemBkd['nidn'] ?? null,
                            'id_smt' => $itemBkd['id_smt'] ?? $semester,
                            'mata_kuliah' => $itemBkd['judul_keg'] ?? null,
                            'sks_mata_kuliah' => $sksMk,
                            'sks_diakui' => $sksDiakui,
                            'stat_kegiatan' => $itemBkd['stat_kegiatan'] ?? null, 
                            'is_team_teaching' => $isTeamTeaching,
                            'porsi_mengajar_persen' => $porsiMengajar,
                            'updated_at' => now(),
                            'created_at' => now(),
                        ]
                    );

                    $savedCount++;
                }
            }

            return response()->json([
                'status' => 'success',
                'message' => "Berhasil sinkronisasi {$savedCount} data BKD ajar.",
            ]);

        } catch (\Exception $e) {
            return response()->json([
                'status' => 'error',
                'message' => $e->getMessage()
            ], 500);
        }
    }
}
