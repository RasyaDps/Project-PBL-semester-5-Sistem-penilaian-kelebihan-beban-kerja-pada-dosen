# Sistem Integrasi Honorarium Dosen (PNJ)

Aplikasi web untuk menghitung honorarium dosen Politeknik Negeri Jakarta dari dua sumber data:

- **SISTER**: kegiatan non-pengajaran (bimbingan, penguji, PKL, pembimbing akademik, seminar proposal) dari BKD.
- **Academia**: data pegawai/dosen, distribusi SKS, kelas, jadwal perkuliahan, dan tarif honor.

Alurnya: data ditarik (sinkronisasi) → honor dihitung → Keuangan memverifikasi → rekap dan ekspor Excel.

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Backend | Laravel 13 (PHP 8.4 atau 8.5), sesi cookie dengan guard `akun` |
| Database | PostgreSQL |
| Frontend | React + Vite + Tailwind CSS (satu aplikasi dengan Laravel, halaman disajikan oleh `welcome.blade.php`) |
| Login | NIP + password (biasa) dan SSO PNJ (CAS OIDC, authorization code + PKCE) |
| Ekspor | Excel lewat paket `exceljs` |

## Prasyarat

- PHP 8.4 atau 8.5 dengan ekstensi `pdo_pgsql`, `mbstring`, `openssl`, `curl`, `fileinfo` (PHP 8.6 belum didukung Laravel 13)
- Composer
- Node.js 20+ dan npm
- PostgreSQL 18 (file `pgsql-schema.sql` dibuat dengan PostgreSQL 18.6; versi 17 masih bisa) beserta `psql`
- Akses jaringan kampus/VPN untuk SISTER, Academia, dan SSO PNJ
- Laragon (Windows) boleh dipakai untuk PHP, PostgreSQL, dan Composer

## Instalasi

```bash
# 1. Ambil kode, lalu masuk ke folder proyek
git clone https://github.com/<username>/Project-PBL-semester-5-Sistem-penilaian-kelebihan-beban-kerja-pada-dosen.git
cd Project-PBL-semester-5-Sistem-penilaian-kelebihan-beban-kerja-pada-dosen

# 2. Pasang dependensi
composer install
npm install
npm install exceljs        # bila belum ada di package.json

# 3. Siapkan konfigurasi
cp .env.example .env       # Windows: copy .env.example .env
php artisan key:generate
```

> **Bila muncul error `Class "Laravel\Sanctum\Sanctum" not found`** (saat `composer install`, `php artisan serve`, atau `package:discover`), jalankan:
>
> ```bash
> composer require laravel/sanctum --no-scripts
> php artisan package:discover --ansi
> ```

> **Nama file harus sama dengan nama class (PSR-4).** Bila `composer install` menampilkan `does not comply with psr-4 autoloading standard ... Skipping`, ada file yang huruf besar/kecil namanya tidak sama dengan class-nya (misal `Ssocontroller.php`, seharusnya `SsoController.php`). Masih bisa jalan di Windows, tetapi akan gagal pada dua kondisi:
>
> 1. **Di server Linux (hosting/deployment) atau Docker.** Sistem file Linux membedakan huruf besar dan kecil, sehingga Laravel melempar `Class "..." not found` saat memanggil `SsoController`, `DosenTetap`, atau seeder terkait.
> 2. **Saat mode optimasi Composer** (`composer install --optimize-autoloader` atau `composer dump-autoload -o`). Composer men-skip file yang melanggar PSR-4, sehingga class tidak masuk classmap dan tidak ditemukan, bahkan di Windows.
>
> Untuk menjalankan di Linux atau deploy, pastikan nama file diubah sesuai nama class-nya.

Buat database PostgreSQL kosong (misal `sistem_integrasi`), lalu isi bagian database di `.env`:

```dotenv
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=sistem_integrasi
DB_USERNAME=postgres
DB_PASSWORD=...
```

### Membuat database: baseline SQL + migrasi lanjutan

Database dibangun dalam tiga langkah. Dua file SQL di `database/schema/` adalah **baseline** (kondisi database pada saat file itu dibuat),
dan folder `database/migrations/` hanya berisi migrasi **sesudah** baseline itu:

| Langkah | File / perintah | Fungsi |
|---|---|---|
| 1 | `pgsql-schema.sql` | Struktur baseline: tabel, index, foreign key, dan view (tanpa data) |
| 2 | `data-awal.sql` | Data awal: tabel `roles` (5 role), tabel `migrations` (daftar migrasi yang sudah termasuk baseline), dan nilai urutan (sequence) |
| 3 | `php artisan migrate` | Membuat tabel/kolom yang belum ada di baseline, sesuai file di `database/migrations/` |

Jalankan **berurutan** di database yang **kosong**:

```bash
# Windows (Laragon): pakai jalur lengkap bila psql belum ada di PATH, misal
#   "C:\laragon\bin\postgresql\postgresql\bin\psql.exe"
psql -U postgres -d sistem_integrasi -f database/schema/pgsql-schema.sql
psql -U postgres -d sistem_integrasi -f database/schema/data-awal.sql
php artisan migrate
```

Langkah 3 hanya menjalankan migrasi yang namanya **belum tercatat** di tabel `migrations` (yang diisi oleh `data-awal.sql`). Jadi `data-awal.sql` dan
`pgsql-schema.sql` harus berasal dari kondisi database yang sama; bila tidak, `migrate` akan membuat tabel yang sudah ada dan gagal
(lihat *Pemecahan masalah*).

Catatan:

- Jangan menjalankan `php artisan migrate` **sebelum** langkah 1 dan 2. Pada database tanpa tabel `migrations`, Laravel memuat
  `database/schema/pgsql-schema.sql` sendiri tanpa catatan migrasinya, lalu mencoba menjalankan semua file migrasi dan gagal.
- File dump PostgreSQL 17/18 berisi perintah `\restrict` dan `\unrestrict` yang hanya dikenali `psql`. Bila kamu memakai DBeaver dan muncul error, hapus dua baris itu (awal dan akhir file) atau pakai `psql`.
- Pesan `unrecognized configuration parameter "transaction_timeout"` berarti PostgreSQL-mu lebih lama dari 17; barisnya boleh dihapus dari `pgsql-schema.sql`.

Setelah itu, buat akun untuk login lewat seeder di bagian *Login pertama*, karena `data-awal.sql` hanya berisi role dan catatan migrasi. Isi tarif non-pengajaran bila tabel `tarif_non_pengajaran` masih kosong:

```bash
php artisan db:seed --class=TarifNonPengajaranSeeder
```

Tarif pengajaran **tidak** memakai seeder: tarif diambil dari Academia lewat tombol *Sinkronisasi* di Master Data.

### Memperbarui baseline

Baseline tidak perlu diperbarui setiap ada migrasi baru: migrasi baru cukup ditaruh di `database/migrations/` dan dijalankan `php artisan migrate`.
Perbarui baseline hanya bila ingin memadatkan riwayat migrasi. Caranya:

```bash
php artisan migrate:status          # semua harus "Ran"

pg_dump -U postgres -d sistem_integrasi --schema-only --no-owner --no-privileges -f database/schema/pgsql-schema.sql
pg_dump -U postgres -d sistem_integrasi --data-only --no-owner --no-privileges --table=roles --table=migrations -f database/schema/data-awal.sql
```

Jalankan kedua `pg_dump` **pada saat yang sama**, dari database yang semua migrasinya sudah `Ran`. Dengan begitu `data-awal.sql` mencatat semua migrasi, dan file migrasi lama boleh dibiarkan atau dihapus.
Jangan menyertakan tabel `akun`, `pegawai`, `sessions`, atau `personal_access_tokens` di `data-awal.sql`: isinya hash password dan data dosen.

## Konfigurasi `.env`

Jangan pernah meng-commit `.env`. Kunci rahasia (client secret, token) hanya disimpan di `.env`.

### Aplikasi dan sesi

```dotenv
APP_URL=http://localhost:3000        # harus sama dengan alamat yang dibuka di browser dan callback SSO
SESSION_DRIVER=file                  # atau database (tabel sessions sudah ada di pgsql-schema.sql)
SESSION_LIFETIME=120                 # menit; naikkan bila sinkronisasi panjang sering memutus sesi
SESSION_DOMAIN=null
SESSION_COOKIE=integrasi_session     # nama unik agar tidak bentrok dengan aplikasi lain di localhost
```

### SISTER

Isi sesuai `config/sister.php`: alamat server SISTER, username, password, dan id pengguna. Opsi honor:

```dotenv
HONOR_PPH_PERSEN=12                  # tarif PPh 21 cadangan bila golongan tidak diketahui
HONOR_PPH_GOL_IV=15
HONOR_PPH_GOL_III=5
HONOR_PPH_GOL_II=0
HONOR_PPH_GOL_I=0
HONOR_KALIKAN_TATAP_MUKA=true
```

### Academia

```dotenv
ACADEMIA_BASE_URL=https://alamat-server-academia
ACADEMIA_TOKEN=token-dari-academia
ACADEMIA_AUTH_HEADER=Authorization
ACADEMIA_AUTH_SCHEME=Bearer
ACADEMIA_VERIFY_SSL=true
ACADEMIA_TIMEOUT=30
ACADEMIA_COBA_ULANG=2                # ulang otomatis bila Academia membalas 500/502/503/504
```

Token yang kedaluwarsa menghasilkan error 401 saat sinkronisasi. Perbarui `ACADEMIA_TOKEN`, lalu `php artisan config:clear`.

### SSO PNJ

```dotenv
SSO_CAS_BASE=https://dev-id.pnj.ac.id/cas
SSO_CLIENT_ID=...
SSO_CLIENT_SECRET=...
SSO_REDIRECT_URI=http://localhost:3000/auth/callback
SSO_VERIFY_SSL=true
```

`SSO_REDIRECT_URI` harus sama persis dengan yang didaftarkan di SSO PNJ. Pada `local`, `SSO_VERIFY_SSL=false` hanya untuk pengembangan.

## Menjalankan di komputer lokal

Callback SSO terdaftar di `http://localhost:3000/auth/callback`, sehingga **Laravel harus berjalan di port 3000** dan **Vite di port lain (5173)**. Buka aplikasi dari `http://localhost:3000`.

Dua terminal:

```bash
# terminal 1: Laravel
php artisan serve --port=3000

# terminal 2: Vite (HMR)
npm run dev
```

`vite.config.js` menetapkan `server.port = 5173` dengan `strictPort: true`. Vite hanya melayani aset; halaman, `/api`, dan `/auth` dilayani Laravel.

Setelah mengubah `.env`: `php artisan config:clear`.

## Login pertama

Setelah `php artisan migrate`, jalankan seeder akun dummy. Akun ini memegang kelima role, jadi bisa langsung dipakai untuk menarik data pegawai:

```bash
php artisan db:seed --class=AkunDummySeeder
```

- NIP: `990000000000000001`
- Password: nilai `SEED_DUMMY_PASSWORD` di `.env` (bawaan `Password123!`)
- Seeder ini ditolak di environment production.

Setelah login, tarik data pegawai dari Academia lewat menu Master Data. Akun asli lainnya dibuat otomatis saat pegawai ditarik (password kosong, login lewat SSO). Pegawai yang belum punya role diberi role **Dosen**. Role lain diatur Super Admin di *Manajemen Role*.

## Role dan fungsinya

| Role | Fungsi utama |
|---|---|
| Super Admin | Manajemen role dan akun, dashboard sistem |
| Admin Input | Sinkronisasi data (SISTER, Academia), Master Data (tarif, Perdir), data honor |
| Keuangan | Verifikasi honor pengajaran dan non-pengajaran, rekap honor terverifikasi, ekspor Excel |
| Pimpinan | Dashboard pengawasan, data honor, rekap honor |
| Dosen | Melihat distribusi SKS, honor pengajaran (rekap mingguan), honor non-pengajaran, dokumen Perdir |

## Alur kerja yang disarankan (Admin Input)

1. **Tarik pegawai** dari Academia (menu sinkronisasi Academia). Data pegawai (id_sdm, jabatan fungsional, golongan, program studi, kelompok dosen) disimpan di tabel `pegawai`, yang menjadi satu-satunya sumber data dosen.
2. **Sinkron tarif** di *Master Data* → tombol sinkron Academia. Tarif pascasarjana/magister yang diinput manual tidak ikut terhapus.
3. **Sinkron pengajaran** dari Academia: distribusi SKS, kelas, dan jadwal untuk semester yang dipilih.
4. **Sinkron non-pengajaran** dari SISTER (tombol SISTER hanya untuk non-pengajaran).
5. Keuangan memverifikasi per dosen, lalu membuka **Rekap Honor** dan mengekspor Excel.
6. **Dokumen Perdir** (PDF) diunggah di Master Data. Dosen hanya bisa melihat.

Ketentuan perhitungan penting:

- Honor pengajaran dihitung **mingguan** sejak sesi paling awal: tarif × (SKS 100% + 0,5 × SKS 50%) dari distribusi SKS, per kelas per minggu.
- Tarif dicari menurut jenis kelas (Reguler, kerja sama per mitra, Pascasarjana) dan jabatan fungsional/golongan dosen. Kelas **pascasarjana dikenali dari jurusan "Pascasarjana" atau prodi berawalan "Magister"**.
- PPh 21 menurut golongan: IV 15%, III 5%, II/I 0%, cadangan `HONOR_PPH_PERSEN`.
- Rekap hanya memuat honor yang sudah **terverifikasi** Keuangan.
- Kelas yang tarifnya tidak ketemu honornya dibiarkan kosong dan diberi catatan alasan.

## Perintah Artisan

```bash
php artisan honor:audit-tarif 20251           # cek kelas distribusi yang tarifnya tidak ketemu
php artisan honor:audit-tarif 20251 --detail  # tampilkan semua yang bermasalah
php artisan honor:tarik {nip} {smt}           # tarik honor satu dosen
php artisan sister:kelas-bkd {smt} --nip=...  # tarik kelas BKD dari SISTER
php artisan sister:honor-lihat {smt} --nip=... # lihat honor kelas tersimpan
php artisan sister:non-pengajaran {smt} --nip=... # lihat data mentah non-pengajaran
```

Kode semester: tahun + 1 (ganjil) atau 2 (genap), misal `20251`.

## Struktur penting

```
app/Http/Controllers/Api/     Controller API (Pegawai, Honor, Rekap, Dashboard, Perdir, Tarif, Sinkron, ...)
app/Http/Controllers/SsoController.php   Login SSO (/auth/sso, /auth/callback)
app/Services/                 AcademiaClient, SisterClient, sinkronisasi pegawai & tarif, honor mingguan
app/Services/Bkd/             Aturan hitung: tarif, kelompok dosen, PPh (PajakHonor), non-pengajaran
app/Console/Commands/         Perintah Artisan di atas
database/schema/              pgsql-schema.sql (struktur baseline) dan data-awal.sql (role + catatan migrasi)
database/migrations/          Migrasi lanjutan setelah baseline; dijalankan dengan php artisan migrate
database/seeders/             AkunDummySeeder, TarifNonPengajaranSeeder
config/                       academia.php, sso.php, honor.php
resources/js/src/             Aplikasi React (halaman per role di pages/<role>/)
```

## Struktur database

Tabel inti yang dipakai aplikasi: `pegawai`, `akun`, `roles`, `pegawai_role`, `distribusi_sks`, `academia_kelas`, `academia_sesi`,
`bkd_laporan_sister`, `bkd_ajar_sister`, `kegiatan_non_pengajaran`, `tarif_honor`, `tarif_non_pengajaran`,
`verifikasi_honor`, `verifikasi_honor_non_pengajaran` (dipisah per `kategori`: pendidikan/penunjang), `perdir`, `perdir_riwayat`.
Tabel `pegawai` adalah satu-satunya sumber data dosen (menggantikan `dosen_tetap` dan `dosen_partime`).

Tabel lain di `pgsql-schema.sql` bukan bagian rancangan sistem: tabel bawaan Laravel (`cache`, `cache_locks`, `jobs`, `job_batches`,
`failed_jobs`, `sessions`, `migrations`), sisa versi lama (`users`, `dosen_tetap`, `dosen_partime`, `dosen_semester`, `kelas_bkd`,
`personal_access_tokens`), dan `sinkron_log`. Sisa versi lama kemungkinan tidak terpakai; periksa dulu di kode sebelum menghapusnya.
View `v_honor_non_pengajaran` membaca kolom tabel `kegiatan_non_pengajaran`, jadi jangan menghapus kolom tabel itu tanpa memeriksa view-nya.

Relasi antartabel, selain `akun` dan `pegawai_role`, dijaga oleh aplikasi lewat kolom `id_sdm`/`nip`/`id_smt`, bukan foreign key,
karena data dari Academia dan SISTER bisa datang tidak berurutan.

## Dokumen Perdir

PDF disimpan di `storage/app/private/perdir` dan hanya dapat dibuka lewat endpoint yang butuh login. Batas ukuran 10 MB; bila unggahan gagal, naikkan `upload_max_filesize` dan `post_max_size` di `php.ini`. Setiap unggah, ganti file, ubah, dan hapus tercatat (siapa dan kapan) di tabel `perdir_riwayat`.

## Pemecahan masalah

| Gejala | Penyebab dan solusi |
|---|---|
| `Unauthenticated` saat sinkron panjang | Sesi habis atau login ganda. Login ulang, naikkan `SESSION_LIFETIME`. |
| Error 500/504 dari Academia | Masalah di server Academia. Klien mencoba ulang otomatis; jalankan ulang untuk dosen yang gagal. |
| 401 dari Academia | Token `ACADEMIA_TOKEN` kedaluwarsa. Perbarui lalu `php artisan config:clear`. |
| `ERR_CONNECTION_REFUSED` di `localhost:3000/auth/callback` | Laravel belum jalan di port 3000. Jalankan `php artisan serve --port=3000`. |
| "Cookie login SSO tidak terbaca" atau "Sesi login SSO tidak valid" | Cookie tidak sampai ke callback, biasanya karena aplikasi dibuka lewat host lain (`127.0.0.1`, nama virtual host) padahal callback ke `localhost`. Buka dari `http://localhost:3000`, beri `SESSION_COOKIE` unik, hapus cookie localhost, jangan refresh halaman callback. |
| `relation "..." already exists` saat menjalankan `pgsql-schema.sql` | Database tidak kosong. Buat database baru, atau hapus dan buat ulang, lalu jalankan `pgsql-schema.sql` lagi. |
| `\restrict` tidak dikenali (DBeaver) | Jalankan lewat `psql`, atau hapus baris `\restrict`/`\unrestrict` dari `pgsql-schema.sql`. |
| `Class "Laravel\Sanctum\Sanctum" not found` saat `composer install`, `php artisan serve`, atau `package:discover` | Paket Sanctum belum terpasang di `vendor/`. Jalankan `composer require laravel/sanctum --no-scripts`, lalu `php artisan package:discover --ansi`. |
| Peringatan `does not comply with psr-4 autoloading standard ... Skipping` | Nama file tidak sama persis (huruf besar/kecil) dengan nama class-nya, misal `Ssocontroller.php` seharusnya `SsoController.php`. Terjadi bila file diganti nama di Windows lalu di-push ke Git. Ganti nama file sesuai class (lihat catatan di bagian Instalasi). |
| `php artisan migrate` error `relation ... already exists` | Catatan di tabel `migrations` (`data-awal.sql`) tidak cocok dengan struktur `pgsql-schema.sql`, misal keduanya di-dump pada waktu berbeda. Buat ulang database kosong, lalu dump ulang keduanya dari database yang sama (lihat *Memperbarui baseline*). |
| Layar putih/tidak ada gaya di `localhost:3000` | `npm run dev` belum jalan atau port Vite bentrok. |
| `Failed to resolve import "exceljs"` | `npm install exceljs`, lalu `npm run dev -- --force`. |
| Command Artisan "is not defined" | Pastikan file ada di `app/Console/Commands/`, lalu `php artisan optimize:clear`. |
| Honor kosong pada kelas tertentu | Jalankan `php artisan honor:audit-tarif {smt}`. Penyebab umum: tarif jenis kelas belum ada, golongan/jabatan pegawai kosong. |
| Unggah Perdir gagal | Cek batas ukuran PHP dan izin tulis folder `storage/`. |

## Keamanan

- `.env`, token Academia, dan client secret SSO tidak boleh masuk repositori. Jika pernah terlihat di chat atau log, ganti.
- Lindungi semua route API dengan `auth:akun` (dan batasi per role untuk fitur admin).
- Setelah SSO stabil, kolom `akun.password` dan login biasa dapat dimatikan secara bertahap.
