<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Honor bruto pada saat diverifikasi. Dipakai untuk mendeteksi perubahan angka setelah data ditarik ulang:
     * bila bruto sekarang berbeda, status "terverifikasi" dikembalikan ke "belum" supaya diperiksa ulang.
     */
    public function up(): void
    {
        foreach (['verifikasi_honor', 'verifikasi_honor_non_pengajaran'] as $tabel) {
            Schema::table($tabel, function (Blueprint $t) {
                $t->bigInteger('bruto_saat_verifikasi')->nullable();
            });
        }
    }

    public function down(): void
    {
        foreach (['verifikasi_honor', 'verifikasi_honor_non_pengajaran'] as $tabel) {
            Schema::table($tabel, function (Blueprint $t) {
                $t->dropColumn('bruto_saat_verifikasi');
            });
        }
    }
};