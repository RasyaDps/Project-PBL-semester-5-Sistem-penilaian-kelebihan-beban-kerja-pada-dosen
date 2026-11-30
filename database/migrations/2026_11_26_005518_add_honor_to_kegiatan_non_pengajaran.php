<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kegiatan_non_pengajaran', function (Blueprint $t) {
            $t->string('kode_tarif', 40)->nullable();          // kode di tarif_non_pengajaran
            $t->string('golongan_tarif', 4)->nullable();       // IV | III
            $t->unsignedInteger('tarif')->nullable();          // tarif dasar per mahasiswa (bruto)
            $t->unsignedSmallInteger('persen_tarif')->nullable();
            $t->unsignedInteger('jumlah_dibayar')->nullable(); // jumlah mahasiswa x pengali semester
            $t->unsignedBigInteger('honor')->nullable();       // bruto
            $t->string('status_honor', 20)->nullable();        // dibayar | bkd | cek | bukan_tetap
            $t->text('catatan_honor')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('kegiatan_non_pengajaran', function (Blueprint $t) {
            $t->dropColumn(['kode_tarif', 'golongan_tarif', 'tarif', 'persen_tarif', 'jumlah_dibayar', 'honor', 'status_honor', 'catatan_honor']);
        });
    }
};