<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // 1) Tambahan kolom di pegawai (data dari /referensi/sdm)
        Schema::table('pegawai', function (Blueprint $t) {
            $t->string('nidn')->nullable()->after('nip');
            $t->string('nuptk')->nullable()->after('nidn');
            $t->string('nama_status_pegawai')->nullable()->after('nama_pegawai');
            $t->string('jenis_sdm')->nullable()->after('nama_status_pegawai');
        });

        // Endpoint SDM tidak mengembalikan email, jadi kolom ini harus boleh kosong.
        // (Postgres mengizinkan banyak NULL pada kolom unique.)
        // Pakai SQL langsung agar tidak butuh doctrine/dbal di Laravel lama.
        DB::statement('ALTER TABLE pegawai ALTER COLUMN email DROP NOT NULL');

        // 2) Snapshot pengelompokan DS / DT per dosen per semester.
        // Berdiri sendiri (tanpa FK ke pegawai) karena dosen Non ASN bisa tidak punya NIP,
        // sedangkan pegawai.nip adalah primary key. Kuncinya id_sdm + semester.
        Schema::create('dosen_semester', function (Blueprint $t) {
            $t->id();

            $t->string('id_sdm', 36);
            $t->string('id_smt', 10);                 // kode semester SISTER: 20251 ganjil 2025/2026, 20252 genap, 20261 ganjil 2026/2027
            $t->string('semester', 30);               // label untuk tampilan, mis. "Ganjil 2026/2027"
           // mis. "Ganjil 2026/2027"

            // Identitas (dari /referensi/sdm)
            $t->string('nip')->nullable();
            $t->string('nama');
            $t->string('nidn')->nullable();
            $t->string('nuptk')->nullable();
            $t->string('status_pegawai')->nullable();
            $t->string('jenis_sdm')->nullable();

            // Jabfung & golongan terbaru (nilai apa adanya dari SISTER)
            $t->string('jabatan_fungsional')->nullable();
            $t->string('golongan')->nullable();

            // Tugas tambahan yang dipilih (tanggal disimpan apa adanya, format SISTER belum pasti)
            $t->string('jenis_tugas')->nullable();
            $t->string('unit_kerja')->nullable();
            $t->string('tugas_mulai')->nullable();
            $t->string('tugas_selesai')->nullable();
            $t->unsignedSmallInteger('jumlah_tugas_aktif')->default(0);
            $t->boolean('lebih_dari_satu_tugas')->default(false);

            // Hasil pengelompokan
            $t->string('kelompok', 5)->nullable();            // DS | DT-1 | DT-2 | DT-3 | NULL
            $t->string('status_pemetaan', 20);                // tanpa_tugas | dikenali | belum_terpetakan
            $t->unsignedSmallInteger('sks_wajib')->nullable();
            $t->unsignedSmallInteger('sks_maks')->nullable();

            $t->jsonb('peringatan')->nullable();
            $t->timestamp('ditarik_pada')->nullable();
            $t->timestamps();

            $t->unique(['id_sdm', 'id_smt']);          // dulu: ['id_sdm', 'semester']
            $t->index('nip');
            $t->index(['id_smt', 'kelompok']); 
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dosen_semester');

        DB::statement("UPDATE pegawai SET email = nip || '@placeholder.local' WHERE email IS NULL");
        DB::statement('ALTER TABLE pegawai ALTER COLUMN email SET NOT NULL');

        Schema::table('pegawai', function (Blueprint $t) {
            $t->dropColumn(['nidn', 'nuptk', 'nama_status_pegawai', 'jenis_sdm']);
        });
    }
};