<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Tabel kini berdasar baris BKD; data lama (bentuk berbeda) dibuang dan diisi ulang oleh sinkronisasi.
        DB::table('kegiatan_non_pengajaran')->delete();
        Schema::table('kegiatan_non_pengajaran', function (Blueprint $t) {
            $t->text('judul_aktivitas')->nullable()->after('judul');           // judul di bimbingan/pengujian/penunjang_lain
            $t->string('semester_aktivitas', 40)->nullable()->after('program_studi'); // mis. "2025/2026 Genap"
            $t->unsignedSmallInteger('jumlah_dosen')->nullable()->after('dosen');
            $t->string('cara_cocok', 30)->nullable();                          // nama_mahasiswa | kategori_tunggal | judul | kandidat_tunggal
        });
    }

    public function down(): void
    {
        Schema::table('kegiatan_non_pengajaran', function (Blueprint $t) {
            $t->dropColumn(['judul_aktivitas', 'semester_aktivitas', 'jumlah_dosen', 'cara_cocok']);
        });
    }
};