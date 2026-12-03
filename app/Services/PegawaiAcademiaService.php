<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

/**
 * Menarik data pegawai/dosen dari Academia (modul personalia) dan mencocokkannya dengan DB:
 *   GET /personalia/public/pegawai?page=&limit=   -> daftar {id_sdm, nip, nama}
 *   GET /personalia/public/pegawai/{id_sdm}       -> detail
 * Pegawai baru ditambahkan, yang sudah ada dibandingkan per kolom dan diperbarui bila berubah.
 * Akun baru dibuat dengan password NULL (login nanti lewat SSO).
 */
class PegawaiAcademiaService
{
    public const KELOMPOK = ['DS', 'DT-1', 'DT-2', 'DT-3'];

    public function __construct(private AcademiaClient $client)
    {
    }

    /** Satu halaman daftar pegawai: [['idSdm','nip','nama'], ...] */
    public function halaman(int $page): array
    {
        $json = $this->client->personalia('/pegawai', ['page' => $page, 'limit' => (int) config('academia.pegawai_limit', 100)]);
        $out = [];
        foreach (AcademiaClient::barisDari($json) as $r) {
            $id = trim((string) ($r['id_sdm'] ?? ''));
            if ($id === '') {
                continue;
            }
            $out[] = ['idSdm' => $id, 'nip' => trim((string) ($r['nip'] ?? '')), 'nama' => trim((string) ($r['nama'] ?? ''))];
        }

        return $out;
    }

    /** Detail satu pegawai (isi kunci "data"), atau null bila tidak ditemukan. */
    public function detail(string $idSdm): ?array
    {
        $json = $this->client->personalia('/pegawai/' . rawurlencode($idSdm));
        $d = $json['data'] ?? null;

        return is_array($d) && $d !== [] ? $d : null;
    }

    /** "III/d - Penata Tingkat I" -> "III/d-Penata Tingkat I" (format di tabel tarif_honor). */
    public static function formatGolongan(?string $teks): ?string
    {
        $t = trim(preg_replace('/\s+/', ' ', (string) $teks));
        if ($t === '') {
            return null;
        }
        $t = preg_replace('/\s*-\s*/', '-', $t, 1);

        return $t;
    }

    public static function kelompokDari(?string $level): string
    {
        $l = strtoupper(trim((string) $level));
        $l = preg_replace('/\s+/', '', $l);
        $l = preg_replace('/^DT(\d)$/', 'DT-$1', $l);

        return in_array($l, self::KELOMPOK, true) ? $l : 'DS';
    }

    public static function jenisTetap(?string $jenis): bool
    {
        $j = mb_strtolower(trim((string) $jenis));
        foreach ((array) config('academia.jenis_dosen_tetap', []) as $t) {
            if ($j !== '' && mb_strtolower(trim($t)) === $j) {
                return true;
            }
        }

        return false;
    }

    /**
     * Tarik detail satu pegawai lalu cocokkan dengan DB.
     * @return array {hasil: baru|diperbarui|tetap|dilewati|gagal, nip, nama, perubahan: string[], pesan}
     */
    public function proses(string $idSdm, bool $hanyaDosen = false): array
    {
        try {
            $d = $this->detail($idSdm);
            if ($d === null) {
                return ['hasil' => 'dilewati', 'nip' => null, 'nama' => null, 'perubahan' => [], 'pesan' => 'Detail tidak ditemukan di Academia.'];
            }

            return DB::transaction(fn () => $this->simpan($idSdm, $d, $hanyaDosen));
        } catch (\Throwable $e) {
            return ['hasil' => 'gagal', 'nip' => null, 'nama' => null, 'perubahan' => [], 'pesan' => $e instanceof RuntimeException ? $e->getMessage() : 'Gagal: ' . $e->getMessage()];
        }
    }

    /** Pencocokan + penulisan ke DB dari data detail Academia (dipisah supaya bisa diuji tanpa HTTP). */
    public function simpan(string $idSdm, array $d, bool $hanyaDosen = false): array
    {
        $nip = trim((string) ($d['nip'] ?? ''));
        $nama = trim((string) ($d['nama'] ?? ''));
        if ($nip === '') {
            return ['hasil' => 'dilewati', 'nip' => null, 'nama' => $nama, 'perubahan' => [], 'pesan' => 'Tidak punya NIP, dilewati.'];
        }
        // opsional ($hanyaDosen): tendik (bukan Pendidik) dilewati dan tidak disimpan sama sekali.
        $kategoriAsli = trim((string) ($d['kategori_pegawai'] ?? ''));
        if ($hanyaDosen && mb_strtolower($kategoriAsli) !== 'pendidik') {
            return ['hasil' => 'dilewati', 'nip' => $nip, 'nama' => $nama, 'perubahan' => [],
                'pesan' => 'Bukan dosen (kategori: ' . ($kategoriAsli ?: 'kosong') . '), tidak disimpan.', 'detail' => null];
        }
        $now = now();
        $perubahan = [];
        $baru = false;

        // id_sdm unik: bila dipakai pegawai lain (NIP berbeda) jangan ditimpa
        $pemilik = DB::table('pegawai')->where('id_sdm', $idSdm)->value('nip');
        if ($pemilik !== null && $pemilik !== $nip) {
            return ['hasil' => 'gagal', 'nip' => $nip, 'nama' => $nama, 'perubahan' => [],
                'pesan' => "id_sdm sudah dipakai pegawai lain (NIP $pemilik), periksa manual."];
        }

        $kategori = trim((string) ($d['kategori_pegawai'] ?? '')) ?: null;
        $jenisPeg = trim((string) ($d['jenis_pegawai'] ?? '')) ?: null;
        $nilai = [
            'id_sdm' => $idSdm,
            'nama_pegawai' => $nama !== '' ? $nama : null,
            'nama_status_pegawai' => $jenisPeg,
            'jenis_sdm' => $kategori,
        ];
        // jabatan/prodi dari Academia disimpan di pegawai supaya tampil untuk SEMUA pegawai (bukan hanya dosen_tetap)
        if (Schema::hasColumn('pegawai', 'program_studi')) {
            $js0 = is_array($d['jabatan_struktural'] ?? null) ? $d['jabatan_struktural'] : [];
            $nilai += [
                'jabatan_fungsional' => trim((string) ($d['jabatan_fungsional']['nama'] ?? '')) ?: null,
                'golongan' => self::formatGolongan($d['pangkat_golongan']['nama'] ?? null),
                'program_studi' => trim((string) ($d['homebase']['nama'] ?? '')) ?: null,
                'jabatan_struktural' => trim((string) ($js0['nama'] ?? '')) ?: null,
            ];
        }

        $ada = DB::table('pegawai')->where('nip', $nip)->first();
        if (!$ada) {
            DB::table('pegawai')->insert($nilai + ['nip' => $nip, 'created_at' => $now, 'updated_at' => $now]);
            $baru = true;
        } else {
            $ubah = [];
            foreach ($nilai as $k => $v) {
                if ($v === null && !in_array($k, ['id_sdm', 'jabatan_struktural'], true)) {
                    continue; // Academia kosong: jangan hapus data yang sudah ada
                }
                if ((string) ($ada->$k ?? '') !== (string) $v) {
                    $perubahan[] = "$k: " . ($ada->$k ?? '-') . ' → ' . $v;
                    $ubah[$k] = $v;
                }
            }
            if ($ubah) {
                DB::table('pegawai')->where('nip', $nip)->update($ubah + ['updated_at' => $now]);
            }
        }

        // akun: password NULL (kolom akun.password harus nullable, lihat migration 2026_12_01)
        if (!DB::table('akun')->where('nip', $nip)->exists()) {
            $akun = ['nip' => $nip, 'status_akun' => 'aktif', 'created_at' => $now, 'updated_at' => $now];
            if (Schema::hasColumn('akun', 'password')) {
                $akun['password'] = null;
            }
            DB::table('akun')->insert($akun);
            $perubahan[] = 'akun dibuat (password kosong)';
        }

        $pendidik = mb_strtolower((string) $kategori) === 'pendidik';
        if ($pendidik) {
            $perubahan = array_merge($perubahan, $this->cocokkanDosen($nip, $d, $jenisPeg, $now));
        }
        // semua pegawai hasil tarikan yang belum punya role diberi role bawaan "Dosen"
        $this->pastikanRoleDosen($nip, $perubahan);

        return [
            'hasil' => $baru ? 'baru' : ($perubahan ? 'diperbarui' : 'tetap'),
            'nip' => $nip, 'nama' => $nama,
            'perubahan' => $baru ? [] : $perubahan,
            'pesan' => null,
            'detail' => [
                'jenis' => $jenisPeg, 'kategori' => $kategori,
                'jabfung' => trim((string) ($d['jabatan_fungsional']['nama'] ?? '')) ?: null,
                'golongan' => self::formatGolongan($d['pangkat_golongan']['nama'] ?? null),
                'prodi' => trim((string) ($d['homebase']['nama'] ?? '')) ?: null,
                'jabatan' => trim((string) ($d['jabatan_struktural']['nama'] ?? '')) ?: null,
                'level' => trim((string) ($d['jabatan_struktural']['level_struktural'] ?? '')) ?: null,
            ],
        ];
    }

    /** dosen_tetap: dibuat/diperbarui bila dosen tetap; dosen part-time yang sudah ada tidak diubah klasifikasinya. */
    private function cocokkanDosen(string $nip, array $d, ?string $jenisPeg, $now): array
    {
        if (DB::table('dosen_partime')->where('nip', $nip)->exists()) {
            return [];
        }
        $tetapAda = DB::table('dosen_tetap')->where('nip', $nip)->first();
        if (!$tetapAda && !self::jenisTetap($jenisPeg)) {
            return [];
        }
        $js = is_array($d['jabatan_struktural'] ?? null) ? $d['jabatan_struktural'] : [];
        $baru = [
            'golongan' => self::formatGolongan($d['pangkat_golongan']['nama'] ?? null),
            'jabatan_fungsional' => trim((string) ($d['jabatan_fungsional']['nama'] ?? '')) ?: null,
            'program_studi' => trim((string) ($d['homebase']['nama'] ?? '')) ?: null,
            'kelompok_dosen' => self::kelompokDari($js['level_struktural'] ?? null),
            'tugas_tambahan' => trim((string) ($js['nama'] ?? '')) ?: null,
        ];
        if (!$tetapAda) {
            DB::table('dosen_tetap')->insert($baru + ['created_at' => $now, 'updated_at' => $now]
                + ['nip' => $nip]);

            return ['dosen tetap ditambahkan (' . $baru['kelompok_dosen'] . ')'];
        }
        $out = [];
        $ubah = [];
        foreach ($baru as $k => $v) {
            // golongan/jabfung/prodi dari Academia yang kosong tidak menghapus data lama; tugas & kelompok mengikuti Academia
            if ($v === null && !in_array($k, ['tugas_tambahan'], true)) {
                continue;
            }
            if ((string) ($tetapAda->$k ?? '') !== (string) ($v ?? '')) {
                $out[] = "$k: " . ($tetapAda->$k ?? '-') . ' → ' . ($v ?? '-');
                $ubah[$k] = $v;
            }
        }
        if ($ubah) {
            DB::table('dosen_tetap')->where('nip', $nip)->update($ubah + ['updated_at' => $now]);
        }

        return $out;
    }

    /** Pegawai tanpa role sama sekali diberi role "Dosen" (bila rolenya ada di tabel roles). */
    private function pastikanRoleDosen(string $nip, array &$perubahan): void
    {
        if (DB::table('pegawai_role')->where('nip', $nip)->exists()) {
            return;
        }
        $id = null;
        foreach (DB::table('roles')->get(['id_role', 'nama_role']) as $r) {
            if (preg_replace('/[^a-z0-9]/', '', mb_strtolower((string) $r->nama_role)) === 'dosen') {
                $id = $r->id_role;
                break;
            }
        }
        if ($id !== null) {
            DB::table('pegawai_role')->insert(['nip' => $nip, 'id_role' => $id]);
            $perubahan[] = 'role Dosen dipasang';
        }
    }
}