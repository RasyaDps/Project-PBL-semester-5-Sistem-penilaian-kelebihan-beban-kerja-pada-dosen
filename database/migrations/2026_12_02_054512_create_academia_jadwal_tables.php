<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Cache kelas kuliah per prodi + semester (/academia/public/kelas-kuliah). Diganti utuh per (id_tahun_akademik, id_program_studi).
        Schema::create('academia_kelas', function (Blueprint $t) {
            $t->string('id', 60);                              // id kelas kuliah (uuid)
            $t->string('id_tahun_akademik', 10);
            $t->string('id_program_studi', 60);
            $t->string('id_matkul', 60)->nullable();
            $t->string('id_jenis_kelas', 60)->nullable();
            $t->string('nama_kelas', 100)->nullable();
            $t->decimal('sks', 8, 2)->nullable();
            $t->timestamps();

            $t->primary(['id', 'id_tahun_akademik']);
            $t->index(['id_tahun_akademik', 'id_program_studi']);
        });

        // Sesi pertemuan milik SATU dosen (/academia/public/rencana-jadwal, hanya yang pengajarnya dosen itu).
        // Diganti utuh per (id_sdm, id_smt) setiap sinkronisasi.
        Schema::create('academia_sesi', function (Blueprint $t) {
            $t->id();
            $t->string('id_sdm', 60);
            $t->string('nip', 30)->nullable();
            $t->string('id_smt', 10);
            $t->string('id_kelas_kuliah', 60);
            $t->string('kunci_kelas', 255);                    // id_program_studi|id_matkul|nama_kelas (sama dengan distribusi_sks)
            $t->date('tanggal');
            $t->string('jam_kuliah', 40)->nullable();
            $t->string('ruang', 150)->nullable();
            $t->decimal('sks', 8, 2)->nullable();
            $t->string('metode', 30)->nullable();
            $t->string('status', 40)->nullable();
            $t->timestamps();

            $t->index(['id_sdm', 'id_smt']);
            $t->index(['id_smt', 'tanggal']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('academia_sesi');
        Schema::dropIfExists('academia_kelas');
    }
};