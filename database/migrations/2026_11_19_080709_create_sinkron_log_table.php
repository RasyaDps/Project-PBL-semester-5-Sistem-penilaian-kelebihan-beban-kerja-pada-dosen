<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Riwayat sinkronisasi BKD dari SISTER (satu baris = satu kali tekan tombol Sinkronisasi)
        Schema::create('sinkron_log', function (Blueprint $t) {
            $t->id();
            $t->string('id_smt', 5);
            $t->string('status', 20);          // berhasil | sebagian | gagal | dibatalkan
            $t->unsignedInteger('total')->default(0);
            $t->unsignedInteger('berhasil')->default(0);
            $t->unsignedInteger('kosong')->default(0);
            $t->unsignedInteger('dilewati')->default(0);
            $t->unsignedInteger('gagal')->default(0);
            $t->text('pesan')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sinkron_log');
    }
};