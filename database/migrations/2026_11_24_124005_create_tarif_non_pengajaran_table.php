<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tarif_non_pengajaran', function (Blueprint $table) {
            $table->id();
            $table->string('kode', 40)->unique();            // kunci tetap untuk perhitungan, mis. SKRIPSI_PEMBIMBING_1
            $table->string('kelompok', 40);                  // Tugas Akhir/Skripsi, Tesis, Magang/PKL, Pembimbing Akademik
            $table->string('jenis_honor', 120);              // nama tampilan
            $table->string('sumber_data', 120)->nullable();  // endpoint SISTER + id_katgiat yang dipakai sebagai acuan
            $table->string('satuan', 40);                    // per mahasiswa | per mahasiswa per semester
            $table->unsignedSmallInteger('persen')->default(100); // porsi dari tarif (pembimbing 1 = 60, pembimbing 2 = 40)
            $table->unsignedInteger('honor_gol_iv');         // rupiah bruto Gol IV
            $table->unsignedInteger('honor_gol_iii');        // rupiah bruto Gol III
            $table->date('tanggal_expired')->nullable();
            $table->text('catatan')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tarif_non_pengajaran');
    }
};