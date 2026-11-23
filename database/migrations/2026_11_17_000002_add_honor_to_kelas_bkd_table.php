<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('kelas_bkd', function (Blueprint $t) {
            // Hanya terisi untuk kelas berstatus Beban lebih
            $t->decimal('sks_dibayar_100', 5, 2)->nullable()->after('catatan');
            $t->decimal('sks_dibayar_50', 5, 2)->nullable()->after('sks_dibayar_100');
            $t->decimal('sks_tidak_dibayar', 5, 2)->nullable()->after('sks_dibayar_50');
            $t->decimal('honor_kelebihan', 14, 2)->nullable()->after('sks_tidak_dibayar'); // rupiah, bruto
            $t->text('catatan_honor')->nullable()->after('honor_kelebihan');
        });
    }

    public function down(): void
    {
        Schema::table('kelas_bkd', function (Blueprint $t) {
            $t->dropColumn(['sks_dibayar_100', 'sks_dibayar_50', 'sks_tidak_dibayar', 'honor_kelebihan', 'catatan_honor']);
        });
    }
};