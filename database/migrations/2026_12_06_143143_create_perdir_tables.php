<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * Dokumen Perdir (PDF) + riwayat siapa yang mengunggah / mengganti / mengubah / menghapus beserta waktunya.
 * Relasi ke pegawai lewat NIP. Nama pegawai disalin ke riwayat supaya jejak tetap terbaca bila pegawai berubah.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('perdir', function (Blueprint $t) {
            $t->id();
            $t->string('nomor', 100);
            $t->string('judul', 255);
            $t->date('tanggal_penetapan')->nullable();
            $t->boolean('berlaku')->default(true);
            $t->string('nama_file', 255);
            $t->string('path_file', 255);
            $t->unsignedBigInteger('ukuran')->default(0);
            $t->string('diunggah_oleh', 50)->nullable()->index();   // pegawai.nip
            $t->string('diubah_oleh', 50)->nullable()->index();     // pegawai.nip (perubahan terakhir)
            $t->timestamps();
        });

        Schema::create('perdir_riwayat', function (Blueprint $t) {
            $t->id();
            $t->unsignedBigInteger('perdir_id')->nullable()->index();  // dibiarkan bila dokumen dihapus
            $t->string('nomor', 100);
            $t->string('aksi', 20);                                    // unggah | ganti_file | ubah | status | hapus
            $t->string('nip', 50)->nullable()->index();
            $t->string('nama', 150)->nullable();
            $t->string('keterangan', 500)->nullable();
            $t->timestamp('created_at')->useCurrent();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('perdir_riwayat');
        Schema::dropIfExists('perdir');
    }
};