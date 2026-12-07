<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\Response;

/**
 * Dokumen Perdir (PDF).
 *  - Semua pengguna yang login boleh MELIHAT daftar dan membuka PDF (menu dosen hanya view).
 *  - Hanya role Admin Input / Super Admin yang boleh unggah, ganti file, ubah, dan hapus.
 * Setiap perubahan dicatat di perdir_riwayat (siapa + kapan) dengan relasi ke pegawai lewat NIP.
 * File disimpan di disk "local" (storage/app/private) dan hanya bisa dibuka lewat endpoint ini.
 */
class PerdirController extends Controller
{
    private const PENGUBAH = ['Admin Input', 'Super Admin'];
    private const MAKS_KB = 10240; // 10 MB

    /** GET /api/perdir */
    public function index(Request $request): JsonResponse
    {
        $rows = DB::table('perdir as d')
            ->leftJoin('pegawai as pu', 'pu.nip', '=', 'd.diunggah_oleh')
            ->leftJoin('pegawai as pb', 'pb.nip', '=', 'd.diubah_oleh')
            ->orderByDesc('d.berlaku')->orderByDesc('d.tanggal_penetapan')->orderByDesc('d.id')
            ->get(['d.*', 'pu.nama_pegawai as nama_pengunggah', 'pb.nama_pegawai as nama_pengubah']);

        return response()->json([
            'bolehKelola' => $this->bolehKelola($request),
            'data' => $rows->map(fn ($r) => $this->baris($r))->values(),
        ]);
    }

    /** GET /api/perdir/{id}/berkas?unduh=1 : buka PDF (inline) atau unduh */
    public function berkas(Request $request, int $id): Response
    {
        $d = DB::table('perdir')->where('id', $id)->first();
        if (!$d || !Storage::disk('local')->exists($d->path_file)) {
            return response()->json(['message' => 'Berkas tidak ditemukan.'], 404);
        }
        $nama = $d->nama_file;
        $path = Storage::disk('local')->path($d->path_file);

        return response()->file($path, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => ($request->boolean('unduh') ? 'attachment' : 'inline') . '; filename="' . addslashes($nama) . '"',
        ]);
    }

    /** GET /api/perdir/{id}/riwayat */
    public function riwayat(int $id): JsonResponse
    {
        $rows = DB::table('perdir_riwayat')->where('perdir_id', $id)->orderByDesc('id')->get();

        return response()->json(['data' => $rows->map(fn ($r) => $this->riwayatBaris($r))->values()]);
    }

    /** GET /api/perdir-riwayat : seluruh aktivitas (termasuk dokumen yang sudah dihapus) */
    public function riwayatSemua(Request $request): JsonResponse
    {
        if ($tolak = $this->tolak($request)) {
            return $tolak;
        }
        $rows = DB::table('perdir_riwayat')->orderByDesc('id')->limit(100)->get();

        return response()->json(['data' => $rows->map(fn ($r) => $this->riwayatBaris($r))->values()]);
    }

    /** POST /api/perdir (multipart: nomor, judul, tanggalPenetapan, berlaku, berkas) */
    public function store(Request $request): JsonResponse
    {
        if ($tolak = $this->tolak($request)) {
            return $tolak;
        }
        $v = $request->validate([
            'nomor' => ['required', 'string', 'max:100'],
            'judul' => ['required', 'string', 'max:255'],
            'tanggalPenetapan' => ['nullable', 'date'],
            'berlaku' => ['nullable', 'boolean'],
            'berkas' => ['required', 'file', 'mimes:pdf', 'max:' . self::MAKS_KB],
        ], $this->pesan());

        $nip = $this->nip($request);
        $now = now();
        $id = DB::transaction(function () use ($request, $v, $nip, $now) {
            [$path, $nama, $ukuran] = $this->simpanBerkas($request->file('berkas'));
            $id = DB::table('perdir')->insertGetId([
                'nomor' => trim($v['nomor']), 'judul' => trim($v['judul']),
                'tanggal_penetapan' => $v['tanggalPenetapan'] ?? null,
                'berlaku' => $request->boolean('berlaku', true),
                'nama_file' => $nama, 'path_file' => $path, 'ukuran' => $ukuran,
                'diunggah_oleh' => $nip, 'diubah_oleh' => $nip, 'created_at' => $now, 'updated_at' => $now,
            ]);
            $this->catat($id, $v['nomor'], 'unggah', $nip, "Mengunggah $nama");

            return $id;
        });

        return response()->json(['data' => $this->satu($id)], 201);
    }

    /** POST /api/perdir/{id} (multipart; berkas opsional = ganti file). Memakai POST karena PHP tidak membaca multipart di PUT. */
    public function update(Request $request, int $id): JsonResponse
    {
        if ($tolak = $this->tolak($request)) {
            return $tolak;
        }
        $d = DB::table('perdir')->where('id', $id)->first();
        if (!$d) {
            return response()->json(['message' => 'Dokumen tidak ditemukan.'], 404);
        }
        $v = $request->validate([
            'nomor' => ['required', 'string', 'max:100'],
            'judul' => ['required', 'string', 'max:255'],
            'tanggalPenetapan' => ['nullable', 'date'],
            'berlaku' => ['nullable', 'boolean'],
            'berkas' => ['nullable', 'file', 'mimes:pdf', 'max:' . self::MAKS_KB],
        ], $this->pesan());

        $nip = $this->nip($request);
        $now = now();
        DB::transaction(function () use ($request, $v, $d, $nip, $now, $id) {
            $baru = [
                'nomor' => trim($v['nomor']), 'judul' => trim($v['judul']),
                'tanggal_penetapan' => $v['tanggalPenetapan'] ?? null,
                'berlaku' => $request->boolean('berlaku', (bool) $d->berlaku),
                'diubah_oleh' => $nip, 'updated_at' => $now,
            ];
            $ubah = [];
            foreach (['nomor' => 'nomor', 'judul' => 'judul'] as $k => $kol) {
                if ((string) $d->$kol !== (string) $baru[$kol]) {
                    $ubah[] = "$k: {$d->$kol} → {$baru[$kol]}";
                }
            }
            if (substr((string) $d->tanggal_penetapan, 0, 10) !== (string) ($baru['tanggal_penetapan'] ?? '')) {
                $ubah[] = 'tanggal penetapan diubah';
            }
            $statusBerubah = (bool) $d->berlaku !== (bool) $baru['berlaku'];

            $lama = null;
            if ($request->hasFile('berkas')) {
                $lama = $d->path_file;
                [$path, $nama, $ukuran] = $this->simpanBerkas($request->file('berkas'));
                $baru += ['nama_file' => $nama, 'path_file' => $path, 'ukuran' => $ukuran];
            }
            DB::table('perdir')->where('id', $id)->update($baru);

            if ($lama !== null) {
                Storage::disk('local')->delete($lama);
                $this->catat($id, $baru['nomor'], 'ganti_file', $nip, "Mengganti PDF: {$d->nama_file} → {$baru['nama_file']}");
            }
            if ($statusBerubah) {
                $this->catat($id, $baru['nomor'], 'status', $nip, $baru['berlaku'] ? 'Ditandai Berlaku' : 'Ditandai Tidak Berlaku');
            }
            if ($ubah) {
                $this->catat($id, $baru['nomor'], 'ubah', $nip, implode('; ', $ubah));
            }
        });

        return response()->json(['data' => $this->satu($id)]);
    }

    /** DELETE /api/perdir/{id} */
    public function destroy(Request $request, int $id): JsonResponse
    {
        if ($tolak = $this->tolak($request)) {
            return $tolak;
        }
        $d = DB::table('perdir')->where('id', $id)->first();
        if (!$d) {
            return response()->json(['message' => 'Dokumen tidak ditemukan.'], 404);
        }
        $nip = $this->nip($request);
        DB::transaction(function () use ($d, $id, $nip) {
            $this->catat($id, $d->nomor, 'hapus', $nip, "Menghapus dokumen ({$d->nama_file})");
            DB::table('perdir')->where('id', $id)->delete();
        });
        Storage::disk('local')->delete($d->path_file);

        return response()->json(['message' => 'Dokumen dihapus.']);
    }

    // ---------------------------------------------------------------------------------------------

    private function simpanBerkas($file): array
    {
        $asli = $file->getClientOriginalName();
        $nama = Str::limit(preg_replace('/[^\w.\- ()]+/u', '_', $asli), 200, '');
        $path = $file->storeAs('perdir', now()->format('YmdHis') . '_' . Str::random(8) . '.pdf', 'local');

        return [$path, $nama ?: 'perdir.pdf', (int) $file->getSize()];
    }

    private function catat(int $perdirId, string $nomor, string $aksi, ?string $nip, ?string $ket): void
    {
        $nama = $nip ? DB::table('pegawai')->where('nip', $nip)->value('nama_pegawai') : null;
        DB::table('perdir_riwayat')->insert([
            'perdir_id' => $perdirId, 'nomor' => $nomor, 'aksi' => $aksi,
            'nip' => $nip, 'nama' => $nama, 'keterangan' => $ket, 'created_at' => now(),
        ]);
    }

    private function nip(Request $request): ?string
    {
        return $request->user('akun')->nip ?? null;
    }

    private function bolehKelola(Request $request): bool
    {
        $nip = $this->nip($request);
        if (!$nip) {
            return false;
        }

        return DB::table('pegawai_role as pr')->join('roles as r', 'r.id_role', '=', 'pr.id_role')
            ->where('pr.nip', $nip)->whereIn('r.nama_role', self::PENGUBAH)->exists();
    }

    private function tolak(Request $request): ?JsonResponse
    {
        return $this->bolehKelola($request)
            ? null
            : response()->json(['message' => 'Hanya Admin Input atau Super Admin yang boleh mengelola Perdir.'], 403);
    }

    private function pesan(): array
    {
        return [
            'berkas.required' => 'File PDF wajib dipilih.',
            'berkas.mimes' => 'File harus berformat PDF.',
            'berkas.max' => 'Ukuran PDF maksimal 10 MB.',
            'berkas.uploaded' => 'Unggahan gagal. Periksa ukuran file (maks. 10 MB) dan batas upload_max_filesize di php.ini.',
        ];
    }

    private function satu(int $id): ?array
    {
        $r = DB::table('perdir as d')
            ->leftJoin('pegawai as pu', 'pu.nip', '=', 'd.diunggah_oleh')
            ->leftJoin('pegawai as pb', 'pb.nip', '=', 'd.diubah_oleh')
            ->where('d.id', $id)
            ->first(['d.*', 'pu.nama_pegawai as nama_pengunggah', 'pb.nama_pegawai as nama_pengubah']);

        return $r ? $this->baris($r) : null;
    }

    private function baris($r): array
    {
        return [
            'id' => $r->id,
            'nomor' => $r->nomor,
            'judul' => $r->judul,
            'tanggalPenetapan' => $r->tanggal_penetapan ? substr((string) $r->tanggal_penetapan, 0, 10) : null,
            'berlaku' => (bool) $r->berlaku,
            'namaFile' => $r->nama_file,
            'ukuran' => (int) $r->ukuran,
            'diunggahOleh' => ['nip' => $r->diunggah_oleh, 'nama' => $r->nama_pengunggah],
            'diunggahPada' => (string) $r->created_at,
            'diubahOleh' => ['nip' => $r->diubah_oleh, 'nama' => $r->nama_pengubah],
            'diubahPada' => (string) $r->updated_at,
        ];
    }

    private function riwayatBaris($r): array
    {
        return [
            'id' => $r->id, 'perdirId' => $r->perdir_id, 'nomor' => $r->nomor, 'aksi' => $r->aksi,
            'nip' => $r->nip, 'nama' => $r->nama, 'keterangan' => $r->keterangan, 'waktu' => (string) $r->created_at,
        ];
    }
}