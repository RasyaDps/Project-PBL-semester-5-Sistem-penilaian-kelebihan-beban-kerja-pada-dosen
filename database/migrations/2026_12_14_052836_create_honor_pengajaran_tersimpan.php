<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Hasil perhitungan honor pengajaran DISIMPAN, supaya tampilan (rincian mingguan, rekap, verifikasi Keuangan)
 * tidak ikut berubah saat tarif_honor / distribusi_sks berubah. Angka baru baru dipakai setelah dihitung ulang
 * (sinkronisasi dosen atau `php artisan honor:hitung-ulang`).
 *
 *  - honor_pengajaran        : satu baris per kelas per dosen per semester (tarif, SKS yang dibayar, honor per minggu)
 *  - honor_pengajaran_ringkas: satu baris per dosen per semester (jabatan, golongan, hasil banding SISTER)
 * Honor per minggu sebuah kelas selalu sama (tarif x SKS berbayar); jumlah minggu diambil dari academia_sesi.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('honor_pengajaran', function (Blueprint $t) {
            $t->id();
            $t->string('id_sdm', 36);
            $t->string('id_smt', 10);
            $t->string('kunci_kelas', 255);
            $t->text('mata_kuliah')->nullable();
            $t->string('nama_kelas', 100)->nullable();
            $t->text('jenis_kelas')->nullable();
            $t->text('prodi')->nullable();
            $t->text('jurusan')->nullable();
            $t->decimal('sks', 8, 2)->default(0);
            $t->decimal('sks_wajib', 8, 2)->default(0);
            $t->decimal('sks_100', 8, 2)->default(0);
            $t->decimal('sks_50', 8, 2)->default(0);
            $t->decimal('sks_tidak_dibayar', 8, 2)->default(0);
            $t->decimal('sks_berbayar', 8, 2)->default(0);          // sks_100 + 0,5 x sks_50
            $t->decimal('tarif', 14, 2)->nullable();                // null = tarif belum ada / tidak dihitung
            $t->decimal('honor_per_minggu', 14, 2)->nullable();     // tarif x sks_berbayar
            $t->text('catatan_tarif')->nullable();
            $t->string('status_academia', 30)->nullable();
            $t->string('status_sister', 30)->nullable();
            $t->boolean('beda_sister')->default(false);
            $t->text('catatan_banding')->nullable();
            $t->timestamp('dihitung_pada')->nullable();
            $t->timestamps();
            $t->unique(['id_sdm', 'id_smt', 'kunci_kelas']);
            $t->index(['id_sdm', 'id_smt']);
        });

        Schema::create('honor_pengajaran_ringkas', function (Blueprint $t) {
            $t->id();
            $t->string('id_sdm', 36);
            $t->string('id_smt', 10);
            $t->string('jenis_dosen', 20)->nullable();
            $t->string('jabatan_fungsional', 100)->nullable();
            $t->string('golongan', 30)->nullable();
            $t->json('banding')->nullable();
            $t->timestamp('dihitung_pada')->nullable();
            $t->timestamps();
            $t->unique(['id_sdm', 'id_smt']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('honor_pengajaran_ringkas');
        Schema::dropIfExists('honor_pengajaran');
    }
};
