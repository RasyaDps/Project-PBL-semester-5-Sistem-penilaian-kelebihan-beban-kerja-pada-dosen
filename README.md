# Sistem Integrasi Honorarium Dosen (PNJ)

Aplikasi web untuk menghitung honorarium dosen Politeknik Negeri Jakarta dari dua sumber data:

- **SISTER**: kegiatan non-pengajaran (bimbingan, penguji, PKL, pembimbing akademik, seminar proposal) dari BKD.
- **Academia**: data pegawai/dosen, distribusi SKS, kelas, jadwal perkuliahan, dan tarif honor.

Alurnya: data ditarik (sinkronisasi) → honor dihitung → Keuangan memverifikasi → rekap dan ekspor Excel.

## Teknologi

| Bagian | Yang dipakai |
|---|---|
| Backend | Laravel 12 (PHP 8.2+), sesi cookie dengan guard `akun` |
| Database | PostgreSQL |
| Frontend | React + Vite + Tailwind CSS (satu aplikasi dengan Laravel, halaman disajikan oleh `welcome.blade.php`) |
| Login | NIP + password (biasa) dan SSO PNJ (CAS OIDC, authorization code + PKCE) |
| Ekspor | Excel lewat paket `exceljs` |

## Prasyarat

- PHP 8.2 atau lebih baru dengan ekstensi `pdo_pgsql`, `mbstring`, `openssl`, `curl`, `fileinfo`
- Composer
- Node.js 20+ dan npm
- PostgreSQL 14+
- Akses jaringan kampus/VPN untuk SISTER, Academia, dan SSO PNJ
- Laragon (Windows) boleh dipakai untuk PHP, PostgreSQL, dan Composer

## Instalasi

```bash
# 1. Ambil kode, lalu masuk ke folder proyek
cd Sistem_Integrasi

# 2. Pasang dependensi
composer install
npm install
npm install exceljs        # bila belum ada di package.json

# 3. Siapkan konfigurasi
cp .env.example .env       # Windows: copy .env.example .env
php artisan key:generate
```

Buat database PostgreSQL kosong (misal `sistem_integrasi`), lalu isi bagian database di `.env`:

```dotenv
DB_CONNECTION=pgsql
DB_HOST=127.0.0.1
DB_PORT=5432
DB_DATABASE=sistem_integrasi
DB_USERNAME=postgres
DB_PASSWORD=...
```

Jalankan migrasi dan seeder tarif:

```bash
php artisan migrate
php artisan db:seed --class=TarifNonPengajaranSeeder
```

Tarif pengajaran **tidak** memakai seeder: tarif diambil dari Academia lewat tombol *Sinkronisasi* di Master Data.

## Konfigurasi `.env`

Jangan pernah meng-commit `.env`. Kunci rahasia (client secret, token) hanya disimpan di `.env`.

### Aplikasi dan sesi

```dotenv
APP_URL=http://localhost:3000        # harus sama dengan alamat yang dibuka di browser dan callback SSO
SESSION_DRIVER=file                  # atau database (jalankan php artisan migrate)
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

Untuk uji coba tersedia akun dummy yang memegang kelima role:

```bash
php artisan db:seed --class=AkunDummySeeder
```

- NIP: `990000000000000001`
- Password: nilai `SEED_DUMMY_PASSWORD` di `.env` (bawaan `Password123!`)
- Seeder ini ditolak di environment production.

Akun asli dibuat otomatis saat pegawai ditarik dari Academia (password kosong, login lewat SSO). Pegawai yang belum punya role diberi role **Dosen**. Role lain diatur Super Admin di *Manajemen Role*.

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
database/migrations/          Skema; pegawai menggantikan dosen_tetap/dosen_partime
database/seeders/             AkunDummySeeder, TarifNonPengajaranSeeder
config/                       academia.php, sso.php, honor.php
resources/js/src/             Aplikasi React (halaman per role di pages/<role>/)
```

## Migrasi dari `dosen_tetap` / `dosen_partime`

Tabel `pegawai` kini menyimpan kelompok dosen, tugas tambahan, dan tipe dosen. Migrasi menyalin data lama tetapi **tidak menghapus** tabel lama. Hapus `dosen_tetap` dan `dosen_partime` hanya setelah kamu memastikan kelompok, tugas, dan honor tampil benar di aplikasi.

## Dokumen Perdir

PDF disimpan di `storage/app/private/perdir` dan hanya dapat dibuka lewat endpoint yang butuh login. Batas ukuran 10 MB; bila unggahan gagal, naikkan `upload_max_filesize` dan `post_max_size` di `php.ini`. Setiap unggah, ganti file, ubah, dan hapus tercatat (siapa dan kapan) di tabel `perdir_riwayat`.

## Pemecahan masalah

| Gejala | Penyebab dan solusi |
|---|---|
| `Unauthenticated` saat sinkron panjang | Sesi habis atau login ganda. Login ulang, naikkan `SESSION_LIFETIME`. |
| Error 500/504 dari Academia | Masalah di server Academia. Klien mencoba ulang otomatis; jalankan ulang untuk dosen yang gagal. |
| 401 dari Academia | Token `ACADEMIA_TOKEN` kedaluwarsa. Perbarui lalu `php artisan config:clear`. |
| `ERR_CONNECTION_REFUSED` di `localhost:3000/auth/callback` | Laravel belum jalan di port 3000. Jalankan `php artisan serve --port=3000`. |
| "Sesi login SSO tidak valid atau kedaluwarsa" | Cookie sesi tidak sampai ke callback. Buka dari `http://localhost:3000`, beri `SESSION_COOKIE` unik, hapus cookie localhost, jangan refresh halaman callback. |
| Layar putih/tidak ada gaya di `localhost:3000` | `npm run dev` belum jalan atau port Vite bentrok. |
| `Failed to resolve import "exceljs"` | `npm install exceljs`, lalu `npm run dev -- --force`. |
| Command Artisan "is not defined" | Pastikan file ada di `app/Console/Commands/`, lalu `php artisan optimize:clear`. |
| Honor kosong pada kelas tertentu | Jalankan `php artisan honor:audit-tarif {smt}`. Penyebab umum: tarif jenis kelas belum ada, golongan/jabatan pegawai kosong. |
| Unggah Perdir gagal | Cek batas ukuran PHP dan izin tulis folder `storage/`. |

## Keamanan

- `.env`, token Academia, dan client secret SSO tidak boleh masuk repositori. Jika pernah terlihat di chat atau log, ganti.
- Lindungi semua route API dengan `auth:akun` (dan batasi per role untuk fitur admin).
- Setelah SSO stabil, kolom `akun.password` dan login biasa dapat dimatikan secara bertahap.