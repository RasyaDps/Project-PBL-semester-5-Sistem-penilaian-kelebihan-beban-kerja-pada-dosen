<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // Subtotal per baris dan total per kegiatan (dosen + semester + id_katgiat + kategori), seperti kolom
        // SUBTOTAL dan baris "Total" di tampilan detail. Total hanya menjumlah baris berstatus 'dibayar'.
        DB::statement(<<<'SQL'
create or replace view v_honor_non_pengajaran as
select
    k.*,
    k.honor as subtotal,
    count(*) over w as total_mahasiswa,
    coalesce(sum(k.honor) filter (where k.status_honor = 'dibayar') over w, 0) as total_honor_kegiatan
from kegiatan_non_pengajaran k
window w as (partition by k.id_smt, k.id_sdm, k.id_katgiat, k.kategori)
SQL);
    }

    public function down(): void
    {
        DB::statement('drop view if exists v_honor_non_pengajaran');
    }

};