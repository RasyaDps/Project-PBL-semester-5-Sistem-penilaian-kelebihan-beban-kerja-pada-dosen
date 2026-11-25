<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Data non-pengajaran dan penunjang hasil sinkronisasi SISTER. Satu baris = satu kegiatan/aktivitas.
        // Diganti utuh per (id_sdm, id_smt) setiap sinkronisasi.
        Schema::create('kegiatan_non_pengajaran', function (Blueprint $t) {
            $t->id();
            $t->string('nip', 30)->nullable();
            $t->string('id_sdm', 60);
            $t->string('id_smt', 5);
            $t->string('sumber', 30);                 // bkd_ajar | bkd_tunjang | bimbingan | pengujian | penunjang_lain
            $t->string('id_katgiat', 20)->nullable(); // 110402, 110403, 110300, 110501, 110502, 110601, 141100
            $t->string('kategori', 200)->nullable();  // nm_kat / kategori_kegiatan
            $t->text('judul')->nullable();
            $t->decimal('sks', 8, 2)->nullable();     // beban_sks BKD
            $t->decimal('nilai', 10, 2)->nullable();
            $t->string('status_kegiatan', 30)->nullable(); // Selesai | Berlanjut | Gagal | Beban lebih
            $t->string('id_aktivitas', 80)->nullable();    // id di bimbingan/pengujian/penunjang_lain
            $t->string('jenis', 150)->nullable();          // jenis_bimbingan / jenis_pengujian / jenis_kepanitiaan
            $t->string('program_studi', 150)->nullable();
            $t->unsignedSmallInteger('urutan_dosen')->nullable(); // urutan dosen ini pada aktivitas (pembimbing 1/2)
            $t->string('kategori_dosen', 150)->nullable();        // kategori_kegiatan dosen ini pada aktivitas
            $t->date('tanggal_mulai')->nullable();
            $t->date('tanggal_selesai')->nullable();
            $t->json('dosen')->nullable();            // [{id_sdm, nama, kategori_kegiatan, urutan}]
            $t->json('mahasiswa')->nullable();        // [{nama, nomor_induk, peran}]
            $t->unsignedSmallInteger('jumlah_mahasiswa')->default(0);
            $t->timestamps();

            $t->index(['id_sdm', 'id_smt']);
            $t->index(['id_smt', 'id_katgiat']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kegiatan_non_pengajaran');
    }
};