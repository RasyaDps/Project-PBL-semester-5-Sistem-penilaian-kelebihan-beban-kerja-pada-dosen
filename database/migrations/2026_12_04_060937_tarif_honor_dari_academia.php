<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Tarif honor kini ditarik dari Academia (/personalia/public/ref/tarif-honor).
 * - id_ref_honor: kunci baris di Academia (dipakai untuk upsert saat sinkronisasi)
 * - id_jenis_kelas: id jenis kelas di Academia
 * - unique(jenis_kelas, jabatan_golongan) dilepas: Academia dapat memuat jenis kelas bernama sama dengan PT berbeda
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tarif_honor', function (Blueprint $table) {
            $table->dropUnique(['jenis_kelas', 'jabatan_golongan']);
            $table->string('id_ref_honor', 64)->nullable()->unique();
            $table->string('id_jenis_kelas', 64)->nullable();
            $table->index(['jenis_kelas', 'jabatan_golongan']);
        });
    }

    public function down(): void
    {
        Schema::table('tarif_honor', function (Blueprint $table) {
            $table->dropIndex(['jenis_kelas', 'jabatan_golongan']);
            $table->dropColumn(['id_ref_honor', 'id_jenis_kelas']);
            $table->unique(['jenis_kelas', 'jabatan_golongan']);
        });
    }
};