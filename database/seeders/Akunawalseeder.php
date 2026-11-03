<?php

namespace Database\Seeders;

use App\Models\Pegawai;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Str;

/**
 * Akun awal (orang sungguhan) untuk masuk ke sistem.
 * Data identitas dibaca dari .env supaya tidak ikut masuk ke Git:
 *   AKUN_NIP=...      (sementara boleh NIM)
 *   AKUN_NAMA=...
 *   AKUN_EMAIL=...
 * Password SSO TIDAK disimpan di mana pun: diverifikasi langsung oleh CAS saat login.
 */
class AkunAwalSeeder extends Seeder
{
    public function run(): void
    {
        $nip = env('AKUN_NIP');
        if (!$nip) {
            $this->command->warn('AKUN_NIP belum diisi di .env, akun awal dilewati.');
            return;
        }

        $pegawai = Pegawai::updateOrCreate(
            ['nip' => $nip],
            [
                'nama_pegawai' => env('AKUN_NAMA', 'Rasya Diandra Putra'),
                'email'        => env('AKUN_EMAIL', $nip . 'Rasya@gmail.com'),
            ]
        );

        // Password lokal acak: tidak dipakai untuk login (login lewat SSO),
        // dan tidak ada password tebakan yang tersimpan.
        User::updateOrCreate(
            ['nip' => $pegawai->nip],
            [
                'password'    => Str::random(40),
                'status_akun' => 'aktif',
            ]
        );

        // Role: semua kecuali Dosen
        $idRole = Role::whereIn('nama_role', ['Super Admin', 'Pimpinan', 'Keuangan', 'Admin Input'])
            ->pluck('id_role');

        $pegawai->roles()->sync($idRole);
    }
}