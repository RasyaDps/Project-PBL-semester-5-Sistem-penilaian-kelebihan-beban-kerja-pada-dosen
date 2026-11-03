<?php

namespace Database\Seeders;

use App\Models\Pegawai;
use App\Models\Role;
use App\Models\User;
use Illuminate\Database\Seeder;

class AkunDummySeeder extends Seeder
{
    public function run(): void
    {
        // Data_Pegawai (dummy)
        $pegawai = Pegawai::updateOrCreate(
            ['nip' => '122333444455555'],
            [
                'id_sdm'       => '00000000-0000-4000-8000-000000000001',
                'nama_pegawai' => 'Rasya',
                'email'        => 'Rasyadiandra@gmail.com',
            ]
        );

        // Akun (password di-hash otomatis oleh cast 'hashed' di model User)
        User::updateOrCreate(
            ['nip' => $pegawai->nip],
            [
                'password'    => 'Rasya',
                'status_akun' => 'aktif',
            ]
        );

        // Semua role kecuali Dosen
        $idRole = Role::whereIn('nama_role', ['Super Admin', 'Pimpinan', 'Keuangan', 'Admin Input'])
            ->pluck('id_role');

        $pegawai->roles()->sync($idRole);
    }
}