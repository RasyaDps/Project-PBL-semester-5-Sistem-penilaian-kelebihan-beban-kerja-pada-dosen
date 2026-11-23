<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Kelas pengajaran dari BKD (semester dengan simpulan asesor "M") + status Selesai / Beban lebih.
        // Satu baris = satu kelas. Berdiri sendiri (tanpa FK), kuncinya id_sdm + id_smt,
        // sama seperti dosen_semester. Nama kolom sengaja sama dengan sheet "Kelas BKD"
        // supaya skrip Python (--db) bisa mengisi tabel ini langsung.
        Schema::create('kelas_bkd', function (Blueprint $t) {
            $t->id();

            $t->string('id_sdm', 36);
            $t->string('nama_sdm')->nullable();
            $t->string('id_smt', 10);                          // kode semester SISTER, mis. 20252
            $t->string('semester', 30)->nullable();            // label dari SISTER, mis. "2025/2026 Genap"

            // Kelas (dari /pengajaran dan /pengajaran/{id})
            $t->string('kode_mata_kuliah', 30)->nullable();
            $t->string('mata_kuliah');
            $t->string('kelas', 30)->nullable();               // null bila ada di BKD tetapi tidak ada di /pengajaran
            $t->string('jenis_kelas', 150)->nullable();        // Reguler | <prodi> - CCIT | <prodi> - MSU
            $t->decimal('sks', 5, 2)->nullable();
            $t->string('nama_program_studi')->nullable();
            $t->unsignedSmallInteger('tatap_muka_realisasi')->nullable();
            $t->string('status_team_teaching', 30)->nullable(); // Team teaching | Non team teaching

            // Status menurut BKD (per mata kuliah) dan hasil penentuan per kelas
            $t->string('status_bkd', 20)->nullable();           // Selesai | Beban lebih | Campuran
            $t->unsignedSmallInteger('bkd_selesai')->default(0);
            $t->unsignedSmallInteger('bkd_beban_lebih')->default(0);

            // Dasar penentuan tarif
            $t->string('jabatan_fungsional')->nullable();
            $t->string('golongan')->nullable();
            $t->unsignedInteger('tarif_honor')->nullable();     // rupiah per SKS

            // Kelompok dosen (DS / DT) dan SKS wajib/maks ada di tabel dosen_semester, tidak diulang di sini.

            $t->string('status_hasil', 20)->nullable();         // Selesai | Beban lebih | Perlu cek manual
            $t->text('catatan')->nullable();

            $t->timestamp('ditarik_pada')->useCurrent();
            $t->timestamp('created_at')->useCurrent();
            $t->timestamp('updated_at')->useCurrent();

            $t->index(['id_sdm', 'id_smt']);
            $t->index(['id_smt', 'status_hasil']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kelas_bkd');
    }
};