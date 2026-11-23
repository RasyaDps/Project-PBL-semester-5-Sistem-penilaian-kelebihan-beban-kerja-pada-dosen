<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kelas_bkd', function (Blueprint $t) {
            // 16 minggu dibagi tatap muka per dosen: 16 -> 1, 8 -> 2, 5/6 -> 3 dosen
            $t->unsignedSmallInteger('jumlah_dosen')->nullable();
        });

        // Status verifikasi honor per dosen per semester. Terpisah dari kelas_bkd supaya tidak hilang
        // saat kelas ditarik ulang (sinkronisasi menghapus lalu mengisi ulang baris kelas_bkd).
        Schema::create('verifikasi_honor', function (Blueprint $t) {
            $t->id();
            $t->string('id_sdm', 36);
            $t->string('id_smt', 10);
            $t->string('status', 20)->default('belum');   // belum | terverifikasi | ditolak
            $t->text('catatan')->nullable();
            $t->string('diverifikasi_oleh')->nullable();  // NIP petugas keuangan
            $t->timestamp('diverifikasi_pada')->nullable();
            $t->timestamps();

            $t->unique(['id_sdm', 'id_smt']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('verifikasi_honor');
        Schema::table('kelas_bkd', function (Blueprint $t) {
            $t->dropColumn('jumlah_dosen');
        });
    }
};