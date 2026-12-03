<?php

namespace App\Services\Bkd;

use App\Services\SisterClient;
use Illuminate\Support\Facades\DB;

/**
 * Proses lengkap SATU dosen pada SATU semester: tarik kelas dari BKD (hanya simpulan asesor "M"),
 * tentukan status kelas, hitung honor kelebihan, simpan ke kelas_bkd.
 * Dipakai oleh artisan sister:kelas-bkd dan oleh sinkronisasi dari web.
 *
 * Kelompok dosen (DS / DT-1..3) dan SKS wajib/maks diambil dari DATA PEGAWAI (dosen_tetap.kelompok_dosen),
 * juga untuk semester lampau. dosen_semester hanya cadangan. Honor hanya dihitung untuk dosen tetap.
 */
class HonorKelasService
{
    private $sister;

    public function __construct(SisterClient $sister)
    {
        $this->sister = $sister;
    }

    public static function muatTarif(): array
    {
        return PenentuStatusKelas::indeksTarif(
            DB::table('tarif_honor')->get(['jenis_kelas', 'jabatan_golongan', 'honor', 'tanggal_expired'])
        );
    }

    /**
     * @param array|null  $tarif          hasil muatTarif(); diisi pemanggil bila memproses banyak dosen
     * @param string|null $kelompokManual DS|DT-1|DT-2|DT-3, menimpa data pegawai (opsi --kelompok)
     * @return array status: ok | kosong | gagal; pesan[]; jenis; kelompok; sks_wajib; sks_maks; kelas; honor; baris[]
     */
    public function proses(
        string $idSdm,
        string $smt,
        ?string $nip = null,
        ?string $nama = null,
        ?array $tarif = null,
        ?string $kelompokManual = null
    ): array {
        $hasil = ['status' => 'ok', 'pesan' => [], 'jenis' => null, 'kelompok' => null, 'sks_wajib' => null,
            'sks_maks' => null, 'kelas' => 0, 'honor' => null, 'baris' => []];

        try {
            $pegawai = DB::table('pegawai')->where('id_sdm', $idSdm)->first(['nip', 'nama_pegawai']);
            $nip = $nip ?: ($pegawai->nip ?? null);
            $nama = $nama ?: ($pegawai->nama_pegawai ?? null);
            $tarif = $tarif ?? self::muatTarif();
            $hasil['jenis'] = self::jenisDosen($nip);

            $service = new KelasBkdService($this->sister);
            // jabfung & golongan semester itu: snapshot dosen_semester bila lengkap, kalau tidak dari riwayat SISTER
            $snap = DB::table('dosen_semester')->where('id_sdm', $idSdm)->where('id_smt', $smt)
                ->first(['jabatan_fungsional', 'golongan']);
            if ($snap && $snap->jabatan_fungsional && $snap->golongan) {
                $service->snapshot = (array) $snap;
            }

            $baris = $service->tarik($idSdm, $smt, $nama, $tarif ?: null);
            $hasil['pesan'] = $service->pesan;
        } catch (\Throwable $e) {
            $hasil['status'] = 'gagal';
            $hasil['pesan'][] = $e->getMessage();

            return $hasil;
        }

        if (!$baris) {
            // semester tidak memenuhi asesor / tidak ada pengajaran: data lama tidak disentuh
            $hasil['status'] = 'kosong';

            return $hasil;
        }

        if ($hasil['jenis'] === 'tetap') {
            [$kel, $wajib, $maks, $sumber] = self::kelompok($idSdm, $nip, $smt, $kelompokManual);
            $hasil['kelompok'] = $kel;
            $hasil['sks_wajib'] = $wajib;
            $hasil['sks_maks'] = $maks;
            if ($wajib === null) {
                $hasil['pesan'][] = 'Kelompok dosen (DS/DT) belum diisi di data pegawai: honor ditunda.';
            } elseif ($sumber !== 'data pegawai') {
                $hasil['pesan'][] = "Kelompok $kel diambil dari $sumber (belum diisi di data pegawai).";
            }
            $baris = PenghitungHonor::hitung($baris, $wajib, $maks, (bool) config('sister.honor.kalikan_tatap_muka', true));
        } else {
            $alasan = $hasil['jenis'] === 'partime'
                ? 'dosen part-time: honor mengikuti kontrak, tidak dihitung dengan pita 100%/50%'
                : 'NIP tidak ada di dosen_tetap maupun dosen_partime: honor tidak dihitung';
            foreach ($baris as &$b) {
                $b['sks_dibayar_100'] = null;
                $b['sks_dibayar_50'] = null;
                $b['sks_tidak_dibayar'] = null;
                $b['honor_kelebihan'] = null;
                $b['catatan_honor'] = $alasan;
            }
            unset($b);
            $hasil['pesan'][] = ucfirst($alasan) . '.';
        }

        try {
            DB::transaction(function () use ($idSdm, $smt, $baris) {
                DB::table('kelas_bkd')->where('id_sdm', $idSdm)->where('id_smt', $smt)->delete();
                foreach (array_chunk($baris, 100) as $chunk) {
                    DB::table('kelas_bkd')->insert($chunk);
                }
            });
        } catch (\Throwable $e) {
            $hasil['status'] = 'gagal';
            $hasil['pesan'][] = 'Gagal menyimpan: ' . $e->getMessage();

            return $hasil;
        }

        // data sudah diverifikasi Keuangan tetapi honor berubah setelah ditarik ulang: status dikembalikan
        if ($pesanVerifikasi = VerifikasiHonor::periksaUlang(VerifikasiHonor::PENGAJARAN, $idSdm, $smt)) {
            $hasil['pesan'][] = $pesanVerifikasi;
        }

        $hasil['kelas'] = count($baris);
        $hasil['baris'] = $baris;
        $nilai = array_filter(array_column($baris, 'honor_kelebihan'), function ($v) {
            return $v !== null;
        });
        $hasil['honor'] = $nilai ? array_sum($nilai) : null;

        return $hasil;
    }

    /** 'tetap' | 'partime' | 'tidak_dikenal' menurut tabel dosen_tetap / dosen_partime. */
    public static function jenisDosen(?string $nip): string
    {
        if (!$nip) {
            return 'tidak_dikenal';
        }
        if (DB::table('dosen_tetap')->where('nip', $nip)->exists()) {
            return 'tetap';
        }

        if (DB::table('dosen_partime')->where('nip', $nip)->exists()) {
            return 'partime';
        }

        // pegawai yang ada di data pegawai tetapi belum tercatat di dosen_tetap/dosen_partime dianggap dosen tetap
        // (config sister.honor.anggap_tetap, bawaan true); dosen part-time harus ada di dosen_partime agar tidak ikut
        if (config('sister.honor.anggap_tetap', true) && DB::table('pegawai')->where('nip', $nip)->exists()) {
            return 'tetap';
        }

        return 'tidak_dikenal';
    }

    /**
     * @return array [kelompok|null, sks wajib|null, sks maks|null, sumber|null]
     * Urutan: opsi manual, data pegawai (dosen_tetap.kelompok_dosen), lalu dosen_semester sebagai cadangan.
     */
    public static function kelompok(string $idSdm, ?string $nip, string $smt, ?string $manual = null): array
    {
        $peta = PenghitungHonor::SKS_KELOMPOK;
        if ($manual && isset($peta[$manual])) {
            return [$manual, $peta[$manual][0], $peta[$manual][1], 'opsi manual'];
        }
        $kel = $nip ? DB::table('dosen_tetap')->where('nip', $nip)->value('kelompok_dosen') : null;
        if ($kel && isset($peta[$kel])) {
            return [$kel, $peta[$kel][0], $peta[$kel][1], 'data pegawai'];
        }
        $row = DB::table('dosen_semester')->where('id_sdm', $idSdm)->where('id_smt', $smt)
            ->first(['kelompok', 'sks_wajib', 'sks_maks']);
        if ($row) {
            if ($row->sks_wajib !== null && $row->sks_maks !== null) {
                return [$row->kelompok, (int) $row->sks_wajib, (int) $row->sks_maks, 'dosen_semester'];
            }
            if ($row->kelompok && isset($peta[$row->kelompok])) {
                return [$row->kelompok, $peta[$row->kelompok][0], $peta[$row->kelompok][1], 'dosen_semester'];
            }
        }

        return [null, null, null, null];
    }
}