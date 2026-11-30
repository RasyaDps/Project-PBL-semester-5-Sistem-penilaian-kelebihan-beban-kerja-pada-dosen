<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Status verifikasi Keuangan untuk honor non-pengajaran per dosen per semester.
        // Terpisah dari verifikasi_honor (pengajaran) dan tidak hilang saat data ditarik ulang.
        Schema::create('verifikasi_honor_non_pengajaran', function (Blueprint $t) {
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
        Schema::dropIfExists('verifikasi_honor_non_pengajaran');
    }
};