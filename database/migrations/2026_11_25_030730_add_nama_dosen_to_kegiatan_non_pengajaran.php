<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kegiatan_non_pengajaran', function (Blueprint $t) {
            $t->string('nama_dosen', 200)->nullable()->after('nip');
        });
        // isi baris yang sudah ada dari data pegawai
        DB::statement('update kegiatan_non_pengajaran set nama_dosen = (select p.nama_pegawai from pegawai p where p.id_sdm = kegiatan_non_pengajaran.id_sdm limit 1)');
    }

    public function down(): void
    {
        Schema::table('kegiatan_non_pengajaran', function (Blueprint $t) {
            $t->dropColumn('nama_dosen');
        });
    }
};