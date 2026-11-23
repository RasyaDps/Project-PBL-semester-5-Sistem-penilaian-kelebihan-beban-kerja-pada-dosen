<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('tarif_honor', function (Blueprint $table) {
            $table->id();
            $table->string('jenis', 20)->nullable();         // REGULER | KERJASAMA (null bila di sumber tidak diisi)
            $table->string('pt_kerjasama', 100)->nullable(); // mis. PT CCIT, PT BADAK; null untuk reguler
            $table->string('kode_kerjasama', 10)->nullable(); // kode singkat di nama kelas SISTER, mis. CIT, BDK, MSU
            $table->string('jenis_kelas', 150);              // mis. "Reguler", "Teknik Informatika - CCIT"
            $table->string('jabatan_golongan', 150);         // mis. "Lektor Kepala IV/a-Pembina"; "Lektor ---" = jabfung saja
            $table->unsignedInteger('honor');                // rupiah per SKS (bruto)
            $table->date('tanggal_expired')->nullable();     // null = tidak ada batas
            $table->timestamps();

            $table->unique(['jenis_kelas', 'jabatan_golongan']);
            $table->index('jenis');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('tarif_honor');
    }
};