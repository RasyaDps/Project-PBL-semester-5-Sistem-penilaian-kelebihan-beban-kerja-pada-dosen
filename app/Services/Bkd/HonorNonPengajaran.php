<?php

namespace App\Services\Bkd;

use Carbon\Carbon;

/**
 * Honor non-pengajaran per baris BKD (tarif SBM per mahasiswa, Gol IV atau Gol III). Fungsi murni: tidak menyentuh DB.
 *
 * Aturan:
 *  - Satu baris BKD = satu mahasiswa (judul_keg memuat nama mahasiswa), kecuali pembimbing akademik (110601):
 *    jumlah mahasiswa diambil dari aktivitas pasangannya, tarif per mahasiswa per semester, dikali 1 semester
 *    (semester itu saja: ganjil atau genap sesuai tahun ajaran).
 *  - Dibayar bila melampaui BKD: status "Beban lebih". Pengecualian 110601: yang berstatus "Selesai".
 *    Status lain masuk BKD (tidak dibayar).
 *  - Pembimbing skripsi/TA: tarif penuh x 60% (pembimbing utama, urutan 1: 110403/110404) atau x 40% (pendamping, urutan 2: 110407/110408), peran dari kode kegiatan.
 *  - Gol IV memakai tarif Gol IV; Gol III dan di bawahnya memakai tarif Gol III (SBM hanya memuat dua).
 *  - Honor hanya dosen tetap. Part-time mengikuti kontrak.
 *  - Seminar proposal (141100): jumlah mahasiswa belum tersedia di data SISTER, jadi dihitung 1 mahasiswa (tarif tetap tampil, ada catatan).
 */
class HonorNonPengajaran
{
    /** Status BKD yang dibayar per id_katgiat; selain yang tercantum: "BEBAN LEBIH". */
    public const STATUS_DIBAYAR = ['110601' => 'SELESAI'];
    public const STATUS_DIBAYAR_BAWAAN = 'BEBAN LEBIH';
    /** Pengali semester pembimbing akademik: 1 semester (bukan ganjil + genap). */
    public const KALI_SEMESTER = 1;

    public const TAB_PENUNJANG = 'Penunjang';
    public const TAB_PENDIDIKAN = 'Pendidikan';
    public const JENIS_SEMPRO = 'Penguji Seminar Proposal Mhs Skripsi/TA/Tesis';

    /** Nama jenis kegiatan di tampilan (sama dengan pill kategori halaman Pimpinan), atau null bila tidak dikenal. */
    public static function jenisKegiatan(array $b): ?string
    {
        $kat = mb_strtoupper((string) ($b['kategori'] ?? ''));
        switch ((string) ($b['id_katgiat'] ?? '')) {
            case '110402':
                return str_contains($kat, 'PENDAMPING') ? 'Pembimbing Pendamping Tesis' : 'Pembimbing Utama Tesis';
            case '110406':
                return 'Pembimbing Pendamping Tesis';
            case '110403':
            case '110404':
            case '110407':
            case '110408':
                return 'Pembimbing Skripsi/TA';
            case '110300':
                return 'Pembimbing PKL/Magang';
            case '110501': // ketua penguji
            case '110502': // anggota penguji
                // jenis tugas akhir dari kolom jenis (aktivitas pengujian SISTER); PKL/Magang belum dipakai
                $j = self::jenisPenguji($b);
                if ($j === 'tesis') {
                    return 'Penguji Tesis';
                }
                if ($j === 'magang') {
                    return null; // ide disimpan dulu: tidak ditampilkan
                }

                return 'Penguji Skripsi/TA';
            case '110601':
                return 'Pembimbing Akademik';
            case '141100':
                return self::JENIS_SEMPRO;
        }

        return null;
    }

    /** tesis | skripsi | magang | null (tidak diketahui), dari kolom jenis aktivitas pengujian. */
    public static function jenisPenguji(array $b): ?string
    {
        $j = mb_strtolower((string) ($b['jenis'] ?? ''));
        if ($j === '') {
            return null;
        }
        if (str_contains($j, 'magang') || str_contains($j, 'praktik')) {
            return 'magang';
        }
        if (str_contains($j, 'tesis')) {
            return 'tesis';
        }
        if (str_contains($j, 'skripsi') || str_contains($j, 'tugas akhir')) {
            return 'skripsi';
        }

        return null;
    }

    public static function tab(?string $jenis): string
    {
        return $jenis === self::JENIS_SEMPRO ? self::TAB_PENUNJANG : self::TAB_PENDIDIKAN;
    }

    /** "IV/a-Pembina" -> "IV"; "III/c" -> "III"; "II/b" -> "III" (tarif Gol III); tidak terbaca -> null */
    public static function golonganTarif(?string $golongan): ?string
    {
        if ($golongan === null || !preg_match('/\b(IV|III|II|I)\b/i', $golongan, $m)) {
            return null;
        }

        return strtoupper($m[1]) === 'IV' ? 'IV' : 'III';
    }

    /** Kode tarif di tabel tarif_non_pengajaran untuk satu baris BKD, atau [null, alasan]. */
    public static function kodeTarif(array $b): array
    {
        $kat = mb_strtoupper((string) ($b['kategori'] ?? ''));
        switch ((string) ($b['id_katgiat'] ?? '')) {
            // skripsi dan TA: pembimbing utama (urutan 1) 60%, pendamping (urutan 2) 40%; peran dari kode kegiatan
            case '110403':
            case '110404':
                return ['SKRIPSI_PEMBIMBING_1', null];
            case '110407':
            case '110408':
                return ['SKRIPSI_PEMBIMBING_2', null];
            case '110402':
                if (str_contains($kat, 'PENDAMPING')) { // data lama: pendamping tesis dulu juga memakai 110402
                    return ['TESIS_PEMBIMBING_PENDAMPING', null];
                }

                return ['TESIS_PEMBIMBING_UTAMA', null];
            case '110406':
                return ['TESIS_PEMBIMBING_PENDAMPING', null];
            case '110300':
                return ['MAGANG', null];
            case '110501': // ketua penguji
            case '110502': // anggota penguji: tarif sama dengan ketua (SBM)
                switch (self::jenisPenguji($b)) {
                    case 'tesis':
                        return ['TESIS_PENGUJI', null];
                    case 'skripsi':
                        return ['SKRIPSI_PENGUJI', null];
                    case 'magang':
                        return [null, 'Penguji PKL/Magang belum memiliki tarif (ide disimpan), tidak dibayar'];
                }

                return [null, 'Jenis pengujian (tesis atau skripsi/TA) tidak diketahui karena aktivitas SISTER tidak ketemu: periksa manual'];
            case '110601':
                return ['PEMBIMBING_AKADEMIK', null];
            case '141100':
                // satu tarif untuk seminar proposal skripsi/TA dan tesis (SBM: tarif sama)
                return ['SEMPRO', null];
        }

        return [null, 'id_katgiat tidak dikenal'];
    }

    /**
     * @param array  $b      baris kegiatan_non_pengajaran (id_katgiat, kategori, status_kegiatan, urutan_dosen, jumlah_mahasiswa)
     * @param array  $tarif  kode => ['honor_gol_iv', 'honor_gol_iii', 'persen', 'tanggal_expired']
     * @param string $jenis  tetap | partime | tidak_dikenal
     * @return array kolom honor untuk digabung ke baris: kode_tarif, golongan_tarif, tarif, persen_tarif, jumlah_dibayar, honor, status_honor, catatan_honor
     */
    public static function hitung(array $b, array $tarif, ?string $golongan, string $jenis, ?Carbon $hariIni = null): array
    {
        $o = ['kode_tarif' => null, 'golongan_tarif' => null, 'tarif' => null, 'persen_tarif' => null,
            'jumlah_dibayar' => null, 'honor' => null, 'status_honor' => 'cek', 'catatan_honor' => null];

        $dibayar = self::STATUS_DIBAYAR[(string) ($b['id_katgiat'] ?? '')] ?? self::STATUS_DIBAYAR_BAWAAN;
        $status = mb_strtoupper(trim((string) ($b['status_kegiatan'] ?? '')));
        if ($status !== $dibayar) {
            $o['status_honor'] = 'bkd';
            $o['catatan_honor'] = 'Status ' . ($b['status_kegiatan'] ?? '-') . ': masuk BKD, tidak dibayar.';

            return $o;
        }
        if ($jenis !== 'tetap') {
            $o['status_honor'] = 'bukan_tetap';
            $o['catatan_honor'] = $jenis === 'partime' ? 'Dosen part-time: honor sesuai kontrak.' : 'NIP tidak ada di dosen tetap/part-time.';

            return $o;
        }

        [$kode, $alasan] = self::kodeTarif($b);
        if ($kode === null) {
            if (in_array((string) ($b['id_katgiat'] ?? ''), ['110501', '110502'], true) && self::jenisPenguji($b) === 'magang') {
                $o['status_honor'] = 'bkd'; // tidak dibayar, bukan "cek"
            }
            $o['catatan_honor'] = ucfirst($alasan);

            return $o;
        }
        $o['kode_tarif'] = $kode;
        $t = $tarif[$kode] ?? null;
        if (!$t) {
            $o['catatan_honor'] = "Tarif $kode belum ada di Master Tarif Non-Pengajaran.";

            return $o;
        }
        if (!empty($t['tanggal_expired']) && Carbon::parse($t['tanggal_expired'])->lt($hariIni ?? Carbon::today())) {
            $o['catatan_honor'] = "Tarif $kode sudah kedaluwarsa.";

            return $o;
        }
        $gol = self::golonganTarif($golongan);
        if ($gol === null) {
            $o['catatan_honor'] = 'Golongan dosen pada semester ini belum diketahui.';

            return $o;
        }

        if ($kode === 'PEMBIMBING_AKADEMIK') {
            $jumlah = ($b['cara_cocok'] ?? null) ? (int) ($b['jumlah_mahasiswa'] ?? 0) : null;
            if (!$jumlah) {
                $o['catatan_honor'] = 'Jumlah mahasiswa bimbingan akademik belum diketahui (aktivitas tidak ketemu).';

                return $o;
            }
            $jumlah *= self::KALI_SEMESTER;
            $urutan = ($b['cara_cocok'] ?? null) === 'urutan';
        } else {
            $jumlah = 1;
        }

        $dasar = (int) ($gol === 'IV' ? $t['honor_gol_iv'] : $t['honor_gol_iii']);
        $persen = (int) $t['persen'];
        $catatanPersen = null;
        if (in_array($kode, ['SKRIPSI_PEMBIMBING_1', 'SKRIPSI_PEMBIMBING_2'], true)) {
            // SBM: 60%/40% hanya bila dibimbing lebih dari 1 dosen; pembimbing tunggal 100%
            $jmlDosen = (int) ($b['jumlah_dosen'] ?? 0);
            if ($jmlDosen < 1) {
                $o['catatan_honor'] = 'Jumlah pembimbing skripsi/TA tidak diketahui (aktivitas SISTER tidak ketemu): periksa apakah pembimbing tunggal (100%) atau lebih dari satu (60%/40%).';

                return $o;
            }
            if ($jmlDosen === 1) {
                $persen = 100;
                $catatanPersen = 'Pembimbing tunggal: 100% dari tarif.';
            }
        }
        $o['golongan_tarif'] = $gol;
        $o['tarif'] = $dasar;
        $o['persen_tarif'] = $persen;
        $o['jumlah_dibayar'] = $jumlah;
        $o['honor'] = (int) round($dasar * $persen / 100 * $jumlah);
        $o['status_honor'] = 'dibayar';
        $o['catatan_honor'] = $kode === 'PEMBIMBING_AKADEMIK'
            ? "$jumlah mahasiswa x tarif per mahasiswa per semester, 1 semester."
                . (!empty($urutan) ? ' Pasangan kelas dipasangkan menurut urutan: jumlah per kelas bisa tertukar, total semester tetap.' : '')
            : ((string) ($b['id_katgiat'] ?? '') === '141100'
                ? 'Jumlah mahasiswa seminar proposal belum tersedia dari SISTER: dihitung 1 mahasiswa. Sesuaikan bila lebih.'
                : null);
        if ($catatanPersen) {
            $o['catatan_honor'] = trim(($o['catatan_honor'] ?? '') . ' ' . $catatanPersen);
        }
        if ($golongan !== null && !preg_match('/\bIV\b|\bIII\b/i', $golongan)) {
            $o['catatan_honor'] = trim(($o['catatan_honor'] ?? '') . ' Golongan di bawah III memakai tarif Gol III.');
        }

        return $o;
    }
}