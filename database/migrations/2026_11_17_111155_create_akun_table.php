<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Akun login, 1:1 dengan pegawai. Sementara login memakai NIP + password;
        // username_sso diisi nanti kalau SSO sudah dipakai.
        Schema::create('akun', function (Blueprint $t) {
            $t->id();
            $t->string('nip')->unique(); // unique = 1:1
            $t->string('username_sso')->nullable()->unique();
            $t->string('password');
            $t->string('status_akun', 20)->default('aktif'); // aktif | nonaktif | diblokir
            $t->timestamp('terakhir_login')->nullable();
            $t->rememberToken();
            $t->timestamps();

            $t->foreign('nip')->references('nip')->on('pegawai')->cascadeOnDelete();
        });

        // Data dosen apa adanya dari SISTER (tanpa acuan semester) + kelompok yang bisa diedit di web
        Schema::table('dosen_tetap', function (Blueprint $t) {
            $t->string('kelompok_dosen', 10)->nullable();   // DS | DT-1 | DT-2 | DT-3, bisa diedit manual
            $t->string('tugas_tambahan')->nullable();       // tugas terbaru dari SISTER, walau sudah lewat
            $t->date('tugas_mulai')->nullable();
            $t->date('tugas_selesai')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('dosen_tetap', function (Blueprint $t) {
            $t->dropColumn(['kelompok_dosen', 'tugas_tambahan', 'tugas_mulai', 'tugas_selesai']);
        });
        Schema::dropIfExists('akun');
    }
};