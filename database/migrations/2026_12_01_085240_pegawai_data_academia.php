<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Jabatan/prodi hasil tarikan Academia, disimpan di pegawai agar tampil untuk semua pegawai (termasuk tendik). */
    public function up(): void
    {
        Schema::table('pegawai', function (Blueprint $t) {
            $t->string('jabatan_fungsional', 100)->nullable();
            $t->string('golongan', 100)->nullable();
            $t->string('program_studi', 150)->nullable();
            $t->string('jabatan_struktural', 150)->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('pegawai', function (Blueprint $t) {
            $t->dropColumn(['jabatan_fungsional', 'golongan', 'program_studi', 'jabatan_struktural']);
        });
    }
};