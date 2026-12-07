<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Tabel pegawai menjadi satu-satunya sumber data dosen (menggantikan dosen_tetap dan dosen_partime).
 * Kolom baru: kelompok_dosen, tugas_tambahan, tugas_mulai, tugas_selesai, tipe_dosen (tetap | partime | null).
 * Data yang sudah ada disalin dari dosen_tetap / dosen_partime. Kedua tabel lama TIDAK dihapus di sini;
 * hapus manual setelah hasilnya diperiksa.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pegawai', function (Blueprint $t) {
            if (!Schema::hasColumn('pegawai', 'kelompok_dosen')) {
                $t->string('kelompok_dosen', 10)->nullable();
            }
            if (!Schema::hasColumn('pegawai', 'tugas_tambahan')) {
                $t->string('tugas_tambahan')->nullable();
            }
            if (!Schema::hasColumn('pegawai', 'tugas_mulai')) {
                $t->date('tugas_mulai')->nullable();
            }
            if (!Schema::hasColumn('pegawai', 'tugas_selesai')) {
                $t->date('tugas_selesai')->nullable();
            }
            if (!Schema::hasColumn('pegawai', 'tipe_dosen')) {
                $t->string('tipe_dosen', 10)->nullable();
            }
        });

        $now = now();
        if (Schema::hasTable('dosen_tetap')) {
            DB::table('dosen_tetap')->orderBy('nip')->chunk(200, function ($baris) use ($now) {
                foreach ($baris as $d) {
                    $p = DB::table('pegawai')->where('nip', $d->nip)->first();
                    if (!$p) {
                        continue;
                    }
                    $isi = ['tipe_dosen' => 'tetap', 'updated_at' => $now];
                    foreach (['kelompok_dosen', 'tugas_tambahan', 'tugas_mulai', 'tugas_selesai'] as $k) {
                        if (isset($d->$k) && $d->$k !== null && $d->$k !== '') {
                            $isi[$k] = $d->$k;
                        }
                    }
                    // jabatan/golongan/prodi: data dosen_tetap hanya mengisi yang masih kosong di pegawai (Academia diutamakan)
                    foreach (['jabatan_fungsional', 'golongan', 'program_studi'] as $k) {
                        if (empty($p->$k ?? null) && !empty($d->$k ?? null)) {
                            $isi[$k] = $d->$k;
                        }
                    }
                    DB::table('pegawai')->where('nip', $d->nip)->update($isi);
                }
            });
        }
        if (Schema::hasTable('dosen_partime')) {
            // part-time menang bila NIP ada di kedua tabel
            DB::table('pegawai')->whereIn('nip', DB::table('dosen_partime')->select('nip'))
                ->update(['tipe_dosen' => 'partime', 'updated_at' => $now]);
        }
    }

    public function down(): void
    {
        Schema::table('pegawai', function (Blueprint $t) {
            $t->dropColumn(['kelompok_dosen', 'tugas_tambahan', 'tugas_mulai', 'tugas_selesai', 'tipe_dosen']);
        });
    }
};