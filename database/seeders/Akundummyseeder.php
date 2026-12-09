<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

/**
 * Akun dummy untuk uji coba: SATU akun yang memegang kelima role (Pimpinan, Keuangan, Super Admin, Admin Input, Dosen).
 * Setelah login muncul halaman pilih role; role aktif bisa diganti dari menu profil tanpa login ulang.
 * Meniru cara aplikasi membuat pengguna (PegawaiController@store): pegawai, akun, pegawai_role, dosen_tetap.
 *
 * Jalankan : php artisan db:seed --class=AkunDummySeeder
 * Password : dari SEED_DUMMY_PASSWORD di .env (bawaan: Password123!). Minimal 8 karakter.
 *
 * Aman dijalankan ulang: akun yang sama diperbarui (password dikembalikan ke nilai di atas), bukan digandakan.
 * Ditolak di environment production. NIP dummy berawalan 99 supaya mudah dikenali dan dihapus.
 * Tidak memiliki id_sdm, jadi dilewati saat sinkronisasi SISTER/Academia (tidak mengganggu data asli).
 *
 * Catatan: bila nanti login berpindah penuh ke SSO dan kolom akun.password dihapus, seeder ini tetap jalan
 * (kolom password dilewati otomatis).
 */
class AkunDummySeeder extends Seeder
{
    /** [nip, nama, status_pegawai, jenis_sdm, [roles], dosen(null | [golongan, jabfung, prodi, kelompok])] */
    private const AKUN = [
        // satu akun dev yang memegang kelima role; setelah login muncul halaman pilih role
        ['990000000000000001', 'Akun Dev', 'Aktif', 'Dosen',
            ['Pimpinan', 'Keuangan', 'Super Admin', 'Admin Input', 'Dosen'],
            ['Gol III', 'Lektor', 'Teknik Informatika dan Komputer', 'DS']],
    ];

    public function run(): void
    {
        if (app()->environment('production')) {
            $this->command->error('Dibatalkan: AkunDummySeeder tidak boleh dijalankan di production.');

            return;
        }

        $password = (string) env('SEED_DUMMY_PASSWORD', 'Password123!');
        if (strlen($password) < 8) {
            $this->command->error('SEED_DUMMY_PASSWORD minimal 8 karakter.');

            return;
        }
        $pakaiPassword = Schema::hasColumn('akun', 'password');
        $hash = $pakaiPassword ? Hash::make($password) : null;
        $now = now();

        // peta nama role (dinormalkan: huruf kecil, tanpa spasi/garis bawah) -> id_role yang SUDAH ada di tabel roles
        $peta = [];
        foreach (DB::table('roles')->get(['id_role', 'nama_role']) as $r) {
            $peta[$this->kunci($r->nama_role)] = $r->id_role;
        }

        $laporan = [];
        foreach (self::AKUN as [$nip, $nama, $statusPegawai, $jenisSdm, $roles, $dosen]) {
            DB::transaction(function () use ($nip, $nama, $statusPegawai, $jenisSdm, $roles, $dosen, $hash, $pakaiPassword, $now, $peta, &$laporan) {
                DB::table('pegawai')->updateOrInsert(['nip' => $nip], [
                    'id_sdm' => null,
                    'nama_pegawai' => $nama,
                    'nidn' => null,
                    'nuptk' => null,
                    'nama_status_pegawai' => $statusPegawai,
                    'jenis_sdm' => $jenisSdm,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);

                $akun = ['status_akun' => 'aktif', 'updated_at' => $now];
                if ($pakaiPassword) {
                    $akun['password'] = $hash;
                }
                if (DB::table('akun')->where('nip', $nip)->exists()) {
                    DB::table('akun')->where('nip', $nip)->update($akun);
                } else {
                    DB::table('akun')->insert($akun + ['nip' => $nip, 'created_at' => $now]);
                }

                DB::table('pegawai_role')->where('nip', $nip)->delete();
                $dipasang = [];
                foreach ($roles as $namaRole) {
                    $id = $peta[$this->kunci($namaRole)] ?? null;
                    if ($id === null) {
                        $laporan[] = [$nip, $nama, "role \"$namaRole\" TIDAK ADA di tabel roles (dilewati)"];

                        continue;
                    }
                    DB::table('pegawai_role')->insert(['nip' => $nip, 'id_role' => $id]);
                    $dipasang[] = $namaRole;
                }

                if ($dosen !== null) {
                    [$golongan, $jabfung, $prodi, $kelompok] = $dosen;
                    DB::table('dosen_partime')->where('nip', $nip)->delete();
                    DB::table('dosen_tetap')->upsert(
                        [[
                            'nip' => $nip, 'golongan' => $golongan, 'jabatan_fungsional' => $jabfung,
                            'program_studi' => $prodi, 'kelompok_dosen' => $kelompok,
                            'created_at' => $now, 'updated_at' => $now,
                        ]],
                        ['nip'],
                        ['golongan', 'jabatan_fungsional', 'program_studi', 'kelompok_dosen', 'updated_at']
                    );
                }

                $laporan[] = [$nip, $nama, $dipasang ? implode(' + ', $dipasang) : '(tanpa role)'];
            });
        }

        $this->command->info('Akun dummy siap.');
        $this->command->table(['NIP (untuk login)', 'Nama', 'Role'], $laporan);
        if ($pakaiPassword) {
            $this->command->line("Password semua akun: $password");
        }
    }

    private function kunci(string $nama): string
    {
        return preg_replace('/[^a-z0-9]/', '', mb_strtolower($nama));
    }
}