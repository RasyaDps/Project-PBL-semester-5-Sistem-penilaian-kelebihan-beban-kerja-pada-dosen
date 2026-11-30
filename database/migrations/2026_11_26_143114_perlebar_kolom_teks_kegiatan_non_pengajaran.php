<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    // Teks dari SISTER bisa panjang (mis. nm_kat pembimbing PKL/magang > 200 karakter), jadi semua kolom teks dibuat text.
    private const KOLOM = ['kategori', 'kategori_dosen', 'jenis', 'program_studi', 'semester_aktivitas', 'nama_dosen', 'id_aktivitas'];

    public function up(): void
    {
        // view bergantung pada tabel (k.*), jadi dibuang dulu lalu dibuat ulang
        DB::statement('drop view if exists v_honor_non_pengajaran');
        foreach (self::KOLOM as $k) {
            DB::statement("alter table kegiatan_non_pengajaran alter column $k type text");
        }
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
        // tidak dikembalikan ke varchar: bisa memotong data yang sudah tersimpan
    }
};