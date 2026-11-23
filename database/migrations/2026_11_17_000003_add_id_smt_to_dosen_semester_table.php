<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('dosen_semester', function (Blueprint $t) {
            // Kode semester SISTER (20251 = ganjil 2025/2026, 20252 = genap 2025/2026, 20261 = ganjil 2026/2027).
            // Kolom "semester" (label) tetap ada untuk tampilan.
            $t->string('id_smt', 10)->nullable()->after('semester');
        });

        // Isi otomatis dari label yang sudah ada, format "Ganjil 2026/2027" maupun "2025/2026 Genap".
        // Label yang tidak terbaca dibiarkan NULL (isi manual).
        DB::statement("
            UPDATE dosen_semester
               SET id_smt = substring(semester from '\\d{4}') || CASE WHEN semester ~* 'ganjil' THEN '1' ELSE '2' END
             WHERE semester ~ '\\d{4}' AND semester ~* '(ganjil|genap)'
        ");

        Schema::table('dosen_semester', function (Blueprint $t) {
            $t->unique(['id_sdm', 'id_smt']);
            $t->index('id_smt');
        });
    }

    public function down(): void
    {
        Schema::table('dosen_semester', function (Blueprint $t) {
            $t->dropUnique(['id_sdm', 'id_smt']);
            $t->dropIndex(['id_smt']);
            $t->dropColumn('id_smt');
        });
    }
};