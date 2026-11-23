<?php

namespace App\Services;

/**
 * Memetakan teks `jenis_tugas` dari SISTER ke kelompok DS / DT-1 / DT-2 / DT-3
 * mengikuti Perdir PNJ No. 11/2025 (Pasal 8 dan Lampiran II).
 *
 * - DT-1: Direktur
 * - DT-2: Wakil Direktur, Ketua Jurusan, Ketua Pascasarjana, Ka. PPMPP, Ka. P3M, Ka. SPI
 * - DT-3: Kaprodi, Sekjur, Kalab/Kabeng, Ka. UPA, Sekretaris SPI/UPA, PPK, Staf Khusus Direktur,
 *         Asisten WD, Koordinator (+ Kepala Kantor menurut Lampiran III)
 * - DS  : tidak ada tugas tambahan aktif
 *
 * Teks yang tidak dikenali TIDAK jatuh ke DS: statusnya 'belum_terpetakan'.
 */
class KelompokDosenResolver
{
    /** [SKS wajib/minimal, SKS maksimal] per kelompok (Lampiran II). */
    public const SKS = [
        'DT-1' => [4, 10],
        'DT-2' => [5, 11],
        'DT-3' => [6, 12],
        'DS'   => [10, 16],
    ];

    /**
     * Urutan PENTING: aturan paling spesifik di atas.
     * Mis. "Asisten Wakil Direktur" harus kena DT-3 sebelum pola "wakil direktur" (DT-2),
     * dan "Wakil Direktur" harus kena sebelum pola "direktur" (DT-1).
     */
    private const ATURAN = [
        ['DT-3', '/\basisten\s+wakil\s+direktur\b/'],
        ['DT-3', '/\bstaf\s+khusus\b/'],
        ['DT-3', '/\bsekretaris\b/'],

        ['DT-2', '/\bwakil\s+direktur\b|\bwadir\b/'],
        ['DT-2', '/\b(ketua|kepala)\s+jurusan\b|\bkajur\b/'],
        ['DT-2', '/\b(ketua|kepala)\s+(program\s+)?pascasarjana\b/'],
        ['DT-2', '/penjaminan\s+mutu|\bppmpp\b/'],
        ['DT-2', '/penelitian\s+dan\s+pengabdian|\bp3m\b/'],
        ['DT-2', '/satuan\s+pengawas\s+internal|\bspi\b/'],

        ['DT-1', '/\bdirektur\b/'],

        ['DT-3', '/program\s+studi|\bprodi\b|\bkaprodi\b/'],
        ['DT-3', '/laboratorium|\bkalab\b|bengkel|\bkabeng\b/'],
        ['DT-3', '/unit\s+penunjang|\bupa\b/'],
        ['DT-3', '/pembuat\s+komitmen|\bppk\b/'],
        ['DT-3', '/kepala\s+kantor/'],
        ['DT-3', '/\bkoordinator\b/'],
    ];

    /**
     * @param  string|null  $jenisTugas  teks jenis_tugas dari tugas tambahan yang dipilih
     * @param  bool         $adaTugasAktif  apakah ada tugas tambahan aktif di semester acuan
     * @return array{kelompok: ?string, pemetaan: string, sks_wajib: ?int, sks_maks: ?int}
     */
    public function tentukan(?string $jenisTugas, bool $adaTugasAktif): array
    {
        if (!$adaTugasAktif) {
            return $this->hasil('DS', 'tanpa_tugas');
        }

        $teks = $this->normalisasi($jenisTugas);

        if ($teks !== '') {
            foreach (self::ATURAN as [$kelompok, $pola]) {
                if (preg_match($pola, $teks)) {
                    return $this->hasil($kelompok, 'dikenali');
                }
            }
        }

        return $this->hasil(null, 'belum_terpetakan');
    }

    private function hasil(?string $kelompok, string $pemetaan): array
    {
        [$wajib, $maks] = $kelompok ? self::SKS[$kelompok] : [null, null];

        return [
            'kelompok'  => $kelompok,
            'pemetaan'  => $pemetaan,
            'sks_wajib' => $wajib,
            'sks_maks'  => $maks,
        ];
    }

    private function normalisasi(?string $teks): string
    {
        $teks = mb_strtolower((string) $teks);
        $teks = preg_replace('/[^\p{L}\p{N}]+/u', ' ', $teks);

        return trim((string) $teks);
    }
}