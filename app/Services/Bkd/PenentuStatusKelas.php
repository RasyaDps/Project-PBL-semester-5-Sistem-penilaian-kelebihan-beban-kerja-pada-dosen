<?php

namespace App\Services\Bkd;

/**
 * Logika murni (tanpa API / database): jenis kelas, pencarian tarif, dan penentuan
 * kelas mana yang "Beban lebih" bila satu mata kuliah punya status campuran.
 */
class PenentuStatusKelas
{
    const TATAP_MUKA_NORMAL = 16; // realisasi < 16 = team teaching (hanya label, tidak memengaruhi tarif)

    public static function norm($teks): string
    {
        return trim(preg_replace('/[\s\x{00A0}]+/u', ' ', mb_strtolower((string) $teks)));
    }

    /** "Teknik Informatika - CCIT" == "teknik informatika-ccit" */
    public static function kunciKelas($teks): string
    {
        return str_replace([' - ', '- ', ' -'], '-', self::norm($teks));
    }

    /** Nama jenis kelas pascasarjana; harus sama dengan kolom jenis_kelas di tarif_honor untuk tarif S2. */
    const JENIS_PASCASARJANA = 'Pascasarjana';

    /**
     * Awalan kode mata kuliah program S2. Kampus hanya punya dua prodi S2: MTE (Teknik Elektro, mis. MTE205)
     * dan MTM (Rekayasa Teknologi Manufaktur, mis. MTM206). Kalau ada prodi S2 baru, tambahkan awalannya di sini.
     * Dicocokkan di AWAL kode saja, supaya kode reguler yang memuat M di tengah (mis. TMJ...) atau berawalan M
     * untuk keperluan lain (mis. MKU...) tidak ikut terbaca S2.
     */
    const AWALAN_KODE_PASCASARJANA = ['MTE', 'MTM'];

    public static function pascasarjana($kodeMk): bool
    {
        $kode = strtoupper(trim((string) $kodeMk));
        foreach (self::AWALAN_KODE_PASCASARJANA as $awalan) {
            if (preg_match('/^' . preg_quote($awalan, '/') . '\d{3}/', $kode) === 1) {
                return true;
            }
        }

        return false;
    }

    /**
     * Kode MK S2 = Pascasarjana (kode kelasnya sama dengan reguler, jadi tidak bisa dipakai).
     * Selain itu: akhiran CIT = CCIT, MSU = MSU, lainnya Reguler. CCIT/MSU digabung dengan program studi.
     */
    public static function jenisKelas($kelas, $prodi, $kodeMk = null): string
    {
        if (self::pascasarjana($kodeMk)) {
            return self::JENIS_PASCASARJANA;
        }
        $k = strtoupper(trim((string) $kelas));
        if (substr($k, -3) === 'CIT') {
            $akhiran = 'CCIT';
        } elseif (substr($k, -3) === 'MSU') {
            $akhiran = 'MSU';
        } else {
            return 'Reguler';
        }
        $prodi = trim((string) $prodi);
        return $prodi !== '' ? "$prodi - $akhiran" : $akhiran;
    }

    /** "III/b (Penata Muda Tk. I)" -> "III/b-Penata Muda Tingkat I" (format di tabel tarif_honor) */
    public static function formatGolongan($teks): string
    {
        $t = preg_replace('/\bTk\.?(?=\s|$)/i', 'Tingkat', (string) $teks);
        if (preg_match('/^\s*([IVX]+(?:\/[A-Za-z])?)\s*\((.*)\)\s*$/', $t, $m)) {
            return $m[1] . '-' . trim($m[2]);
        }
        return trim(preg_replace('/\s+/', ' ', $t));
    }

    /** "Lektor Kepala (400.00)" -> "Lektor Kepala" */
    public static function bersihkanJabfung($teks): ?string
    {
        $t = trim(preg_replace('/\s*\(.*\)\s*$/', '', (string) $teks));
        return $t === '' ? null : $t;
    }

    /**
     * Jabatan/golongan di tabel tarif: tanda "---" (jabfung tanpa golongan) dibuang.
     * "Lektor ---" -> "Lektor"; "Lektor III/c-Penata" tetap. Tarif tanpa golongan berlaku untuk semua golongan jabfung itu.
     */
    public static function bersihkanJabatanTarif($teks): string
    {
        $t = trim(preg_replace('/[\s\x{00A0}]+/u', ' ', (string) $teks));
        return trim(preg_replace('/\s*(?:-{3,}|\x{2014}|\x{2013})\s*$/u', '', $t));
    }

    /**
     * Indeks tarif: [kunciKelas|jabatanGolongan => [honor, ...]]. Baris kedaluwarsa dilewati.
     * $rows: iterable berisi jenis_kelas, jabatan_golongan, honor, tanggal_expired.
     */
    public static function indeksTarif($rows): array
    {
        $indeks = [];
        $hariIni = date('Y-m-d');
        foreach ($rows as $r) {
            $r = (array) $r;
            if (empty($r['jenis_kelas']) || empty($r['jabatan_golongan']) || !isset($r['honor'])) {
                continue;
            }
            if (!empty($r['tanggal_expired']) && substr((string) $r['tanggal_expired'], 0, 10) < $hariIni) {
                continue;
            }
            $kunci = self::kunciKelas($r['jenis_kelas']) . '|' . self::norm(self::bersihkanJabatanTarif($r['jabatan_golongan']));
            $indeks[$kunci][(string) (int) $r['honor']] = (int) $r['honor'];
            if (!empty($r['id_jenis_kelas'])) {
                // indeks kedua berdasarkan id jenis kelas Academia (lebih tepat daripada nama)
                $kunciId = 'id:' . self::norm($r['id_jenis_kelas']) . '|' . self::norm(self::bersihkanJabatanTarif($r['jabatan_golongan']));
                $indeks[$kunciId][(string) (int) $r['honor']] = (int) $r['honor'];
            }
        }
        return $indeks;
    }

    /** @return array [honor|null, catatan|null]. Coba "jabfung golongan" dulu, lalu "jabfung" saja (tarif tanpa golongan). */
    public static function cariTarif(array $indeks, string $jenisKelas, string $jabfung, ?string $golongan, ?string $idJenisKelas = null): array
    {
        $pos = strrpos($jenisKelas, ' - ');
        $akhiran = $pos !== false ? substr($jenisKelas, $pos + 3) : $jenisKelas;
        $kelasCoba = [$jenisKelas];
        if ($akhiran !== $jenisKelas && in_array($akhiran, ['CCIT', 'MSU'], true)) {
            $kelasCoba[] = $akhiran;
        }
        $jabCoba = [];
        if ($golongan) {
            $jabCoba[] = self::norm("$jabfung $golongan");
        }
        $jabCoba[] = self::norm($jabfung); // tarif tanpa golongan: cukup jabatan fungsional

        if ($idJenisKelas) {
            foreach ($jabCoba as $jg) {
                $honor = $indeks['id:' . self::norm($idJenisKelas) . '|' . $jg] ?? null;
                if ($honor) {
                    return count($honor) > 1 ? [null, "tarif ganda (id jenis kelas / $jg)"] : [reset($honor), null];
                }
            }
        }
        foreach ($kelasCoba as $jk) {
            foreach ($jabCoba as $jg) {
                $honor = $indeks[self::kunciKelas($jk) . '|' . $jg] ?? null;
                if ($honor) {
                    if (count($honor) > 1) {
                        return [null, "tarif ganda ($jk / $jg)"];
                    }
                    return [reset($honor), null];
                }
            }
        }
        return [null, trim("tarif tidak ditemukan ($jenisKelas; $jabfung " . ($golongan ?: '') . ')')];
    }

    /** Baris distribusi SKS milik program magister (S2): jurusan "Pascasarjana" atau nama prodi berawalan "Magister". */
    public static function barisPascasarjana($r): bool
    {
        $r = (array) $r;
        return self::norm($r['nama_jurusan'] ?? '') === 'pascasarjana'
            || str_starts_with(self::norm($r['nama_program_studi'] ?? ''), 'magister');
    }

    /**
     * Cari tarif untuk satu baris distribusi SKS.
     *  - Pascasarjana: dikenali dari jurusan/prodi (di Academia kelas S2 tercatat sebagai jenis kelas "Reguler"),
     *    tarifnya dicari pada jenis kelas bernama pascasarjana/magister di tarif_honor.
     *  - Lainnya (reguler / kerja sama): id_jenis_kelas lebih dulu, lalu nama jenis kelas.
     */
    public static function cariTarifDistribusi(array $indeks, $r, string $jabfung, ?string $golongan): array
    {
        $r = (array) $r;
        if (self::barisPascasarjana($r)) {
            $nama = [];
            foreach (array_keys($indeks) as $k) {
                if (str_starts_with($k, 'id:')) {
                    continue;
                }
                $jk = explode('|', $k)[0];
                if (preg_match('/pascasarjana|magister/', $jk)) {
                    $nama[$jk] = true;
                }
            }
            $nama = array_keys($nama) ?: [mb_strtolower(self::JENIS_PASCASARJANA)];
            $terakhir = [null, null];
            foreach ($nama as $jk) {
                $terakhir = self::cariTarif($indeks, $jk, $jabfung, $golongan);
                if ($terakhir[0] !== null) {
                    return $terakhir;
                }
            }
            return [null, 'tarif pascasarjana tidak ditemukan (' . trim("$jabfung $golongan") . ')' . (str_contains((string) $terakhir[1], 'ganda') ? ' - ' . $terakhir[1] : '')];
        }

        return self::cariTarif($indeks, (string) (($r['nama_jenis_kelas'] ?? '') ?: 'Reguler'), $jabfung, $golongan, $r['id_jenis_kelas'] ?? null);
    }

    /**
     * Tentukan status_hasil untuk SATU mata kuliah pada SATU semester.
     *
     * @param array         $kelas   [indeks => ['kelas' => ..., 'jenis_kelas' => ...]]
     * @param int           $selesai jumlah baris BKD berstatus Selesai untuk mata kuliah ini
     * @param int           $lebih   jumlah baris BKD berstatus Beban lebih
     * @param callable      $jabGol  fungsi tanpa argumen -> [jabfung|null, golongan|null] (dipanggil hanya bila perlu)
     * @param array|null    $tarif   hasil indeksTarif(), null bila tarif belum tersedia
     * @return array        [indeks => [status_hasil, catatan, tarif_honor, jabatan_fungsional, golongan]]
     */
    public static function tentukan(array $kelas, int $selesai, int $lebih, callable $jabGol, ?array $tarif): array
    {
        $isi = function ($status, $catatan = null, $jab = null, $gol = null, array $honor = []) use ($kelas) {
            $out = [];
            foreach ($kelas as $i => $k) {
                $out[$i] = [
                    'status_hasil'       => $status,
                    'catatan'            => $catatan,
                    'tarif_honor'        => $honor[$i] ?? null,
                    'jabatan_fungsional' => $jab,
                    'golongan'           => $gol,
                ];
            }
            return $out;
        };

        if ($lebih === 0) {
            return $isi('Selesai');
        }
        if ($selesai === 0) {
            return $isi('Beban lebih');
        }

        // Campuran: ada baris Selesai DAN Beban lebih -> bandingkan tarif antar kelas
        $kls = array_filter($kelas, function ($k) {
            return isset($k['kelas']) && $k['kelas'] !== '';
        });
        if (!$kls) {
            return $isi('Perlu cek manual', 'mata kuliah tidak punya kelas di /pengajaran');
        }
        if ($selesai + $lebih !== count($kls)) {
            return $isi('Perlu cek manual', 'jumlah baris BKD (' . ($selesai + $lebih) . ') tidak sama dengan jumlah kelas (' . count($kls) . ')');
        }
        if ($tarif === null) {
            return $isi('Perlu cek manual', 'tarif honor belum tersedia');
        }

        list($jab, $gol) = call_user_func($jabGol);
        if (!$jab) {
            return $isi('Perlu cek manual', 'jabatan fungsional dosen tidak ditemukan', null, $gol);
        }

        $honor = [];
        $masalah = [];
        foreach ($kls as $i => $k) {
            list($h, $catatan) = self::cariTarif($tarif, $k['jenis_kelas'], $jab, $gol);
            if ($h === null) {
                $masalah[] = "kelas {$k['kelas']}: $catatan";
            } else {
                $honor[$i] = $h;
            }
        }
        if ($masalah) {
            return $isi('Perlu cek manual', implode('; ', $masalah), $jab, $gol, $honor);
        }

        // Urutkan dari tarif terbesar. Kalau tarif sama (mis. semua kelas Reguler), urutan ditentukan nama kelas
        // supaya hasilnya selalu sama; tarif sama berarti kelas mana pun yang dipilih tidak mengubah nilai.
        $urut = array_keys($kls);
        usort($urut, function ($a, $b) use ($honor, $kls) {
            return ($honor[$b] <=> $honor[$a]) ?: strcmp((string) $kls[$a]['kelas'], (string) $kls[$b]['kelas']);
        });
        $seri = $honor[$urut[$lebih - 1]] === $honor[$urut[$lebih]];

        $hasil = $isi('Selesai', $seri ? 'tarif sama besar: kelas Beban lebih dipilih berdasarkan urutan nama kelas' : null, $jab, $gol, $honor);
        foreach (array_slice($urut, 0, $lebih) as $i) {
            $hasil[$i]['status_hasil'] = 'Beban lebih'; // kelas bertarif tertinggi = 100% (Perdir Pasal 11 ayat 4)
        }
        return $hasil;
    }
}