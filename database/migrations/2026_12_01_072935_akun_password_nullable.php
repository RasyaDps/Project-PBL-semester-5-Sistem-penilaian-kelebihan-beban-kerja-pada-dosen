<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Akun hasil tarikan Academia dibuat tanpa password (login nanti lewat SSO), jadi kolom harus boleh NULL. */
    public function up(): void
    {
        if (Schema::hasColumn('akun', 'password')) {
            DB::statement('ALTER TABLE akun ALTER COLUMN password DROP NOT NULL');
        }
    }

    public function down(): void
    {
        // sengaja kosong: mengembalikan NOT NULL gagal bila sudah ada akun tanpa password
    }
};