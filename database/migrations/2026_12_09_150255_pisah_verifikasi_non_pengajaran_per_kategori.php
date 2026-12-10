<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Verifikasi non-pengajaran dipisah per kategori: 'pendidikan' dan 'penunjang'.
     * Sebelumnya satu baris per (dosen, semester) berlaku untuk dua tab sekaligus.
     *
     * Data lama: setiap baris menjadi baris 'pendidikan' dan disalin menjadi baris 'penunjang'.
     * Yang sudah terverifikasi dipecah angkanya hanya bila angka lama masih sama dengan honor sekarang
     * (pendidikan + penunjang); bila tidak sama, kedua baris dikembalikan ke "belum" supaya diperiksa ulang.
     */
    public function up(): void
    {
        Schema::table('verifikasi_honor_non_pengajaran', function (Blueprint $t) {
            $t->string('kategori', 20)->default('pendidikan')->after('id_smt'); // pendidikan | penunjang
        });
        Schema::table('verifikasi_honor_non_pengajaran', function (Blueprint $t) {
            $t->dropUnique(['id_sdm', 'id_smt']);
            $t->unique(['id_sdm', 'id_smt', 'kategori']);
        });

        $lama = DB::table('verifikasi_honor_non_pengajaran')->where('kategori', 'pendidikan')->get();
        foreach ($lama as $r) {
            // honor dibayar sekarang, dipisah menurut jenis kegiatan: id_katgiat 141100 (seminar proposal) = penunjang
            $dibayar = DB::table('kegiatan_non_pengajaran')->where('id_sdm', $r->id_sdm)->where('id_smt', $r->id_smt)
                ->where('status_honor', 'dibayar')->get(['id_katgiat', 'honor']);
            $penunjang = (int) $dibayar->where('id_katgiat', '141100')->sum('honor');
            $pendidikan = (int) $dibayar->where('id_katgiat', '!=', '141100')->sum('honor');

            $nilai = (array) $r;
            unset($nilai['id']);
            $catatan = $r->catatan;
            $bruto = ['pendidikan' => null, 'penunjang' => null];
            $status = $r->status;

            if ($r->status === 'terverifikasi') {
                if ($r->bruto_saat_verifikasi !== null && (int) $r->bruto_saat_verifikasi === $pendidikan + $penunjang) {
                    $bruto = ['pendidikan' => $pendidikan, 'penunjang' => $penunjang];
                } else {
                    $status = 'belum';
                    $catatan = 'Verifikasi dipisah per kategori (Pendidikan dan Penunjang); mohon diverifikasi ulang.';
                }
            }

            DB::table('verifikasi_honor_non_pengajaran')->where('id', $r->id)->update([
                'status' => $status, 'catatan' => $catatan, 'bruto_saat_verifikasi' => $bruto['pendidikan'],
            ]);
            DB::table('verifikasi_honor_non_pengajaran')->insert(array_merge($nilai, [
                'kategori' => 'penunjang', 'status' => $status, 'catatan' => $catatan,
                'bruto_saat_verifikasi' => $bruto['penunjang'],
            ]));
        }
    }

    public function down(): void
    {
        // gabungkan kembali: pertahankan baris 'pendidikan', buang baris 'penunjang'
        DB::table('verifikasi_honor_non_pengajaran')->where('kategori', 'penunjang')->delete();
        Schema::table('verifikasi_honor_non_pengajaran', function (Blueprint $t) {
            $t->dropUnique(['id_sdm', 'id_smt', 'kategori']);
            $t->unique(['id_sdm', 'id_smt']);
        });
        Schema::table('verifikasi_honor_non_pengajaran', function (Blueprint $t) {
            $t->dropColumn('kategori');
        });
    }
};