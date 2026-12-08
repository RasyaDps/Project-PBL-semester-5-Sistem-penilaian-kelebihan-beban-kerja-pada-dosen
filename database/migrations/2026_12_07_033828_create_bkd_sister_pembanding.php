<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Data BKD akhir dari SISTER sebagai PEMBANDING / acuan status pengajaran:
 *  - bkd_laporan_sister : simpulan asesor (M = memenuhi) per dosen per semester
 *  - bkd_ajar_sister    : status per mata kuliah (jumlah kelas Selesai dan Beban lebih)
 * Dipisah dari kelas_bkd (jalur SISTER lama) supaya tidak saling menimpa.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bkd_laporan_sister', function (Blueprint $t) {
            $t->id();
            $t->string('id_sdm', 36);
            $t->string('id_smt', 10);
            $t->boolean('ada_laporan')->default(false);      // false = semester itu tidak ada di laporan akhir BKD
            $t->string('simpulan_asesor', 20)->nullable();   // M = memenuhi
            $t->timestamp('ditarik_pada')->useCurrent();
            $t->timestamps();
            $t->unique(['id_sdm', 'id_smt']);
        });

        Schema::create('bkd_ajar_sister', function (Blueprint $t) {
            $t->id();
            $t->string('id_sdm', 36);
            $t->string('id_smt', 10);
            $t->string('kunci', 255);                        // nama mata kuliah dinormalkan
            $t->string('mata_kuliah', 255);
            $t->unsignedSmallInteger('selesai')->default(0);
            $t->unsignedSmallInteger('beban_lebih')->default(0);
            $t->decimal('sks', 6, 2)->nullable();
            $t->timestamps();
            $t->index(['id_sdm', 'id_smt']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bkd_ajar_sister');
        Schema::dropIfExists('bkd_laporan_sister');
    }
};