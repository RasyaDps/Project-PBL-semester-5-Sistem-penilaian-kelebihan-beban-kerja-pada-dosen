<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Distribusi SKS dosen dari Academia (/academia/public/distribusi-sks-dosen). Satu baris = satu kelas dosen itu.
        // Diganti utuh per (id_sdm, id_tahun_akademik) setiap sinkronisasi.
        Schema::create('distribusi_sks', function (Blueprint $t) {
            $t->id();
            $t->string('nip', 30)->nullable();
            $t->string('id_sdm', 60);
            $t->string('id_tahun_akademik', 10);          // kode seperti 20261
            $t->string('id_jurusan', 60)->nullable();
            $t->text('nama_jurusan')->nullable();
            $t->string('id_program_studi', 60)->nullable();
            $t->text('nama_program_studi')->nullable();
            $t->string('id_jenis_kelas', 60)->nullable();
            $t->text('nama_jenis_kelas')->nullable();
            $t->text('nama_kelas')->nullable();
            $t->string('id_matkul', 60)->nullable();
            $t->text('nama_matkul')->nullable();
            $t->decimal('sks', 8, 2)->nullable();
            $t->text('metode_pengajaran')->nullable();
            $t->unsignedSmallInteger('jumlah_dosen')->nullable();
            $t->decimal('wm', 8, 2)->default(0);                       // wajib mengajar
            $t->decimal('kelebihan_sks_100', 8, 2)->default(0);
            $t->decimal('kelebihan_sks_50', 8, 2)->default(0);
            $t->decimal('kelebihan_tidak_dibayar', 8, 2)->default(0);
            $t->timestamps();

            $t->index(['id_sdm', 'id_tahun_akademik']);
        });

        // riwayat sinkronisasi kini memuat dua sumber: SISTER dan Academia
        Schema::table('sinkron_log', function (Blueprint $t) {
            $t->string('sumber', 20)->default('sister');
        });
    }

    public function down(): void
    {
        Schema::table('sinkron_log', function (Blueprint $t) {
            $t->dropColumn('sumber');
        });
        Schema::dropIfExists('distribusi_sks');
    }
};