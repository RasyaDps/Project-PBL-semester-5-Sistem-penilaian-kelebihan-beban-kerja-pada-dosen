<?php

namespace App\Services;

use Illuminate\Support\Facades\DB;
use RuntimeException;

/**
 * Menarik semua tarif honor dari Academia (GET /personalia/public/ref/tarif-honor, berhalaman)
 * dan menggantikan isi tabel tarif_honor (termasuk data seeder lama).
 *
 * Pemetaan: nama_jabatan + kode_golongan-nama_pangkat -> jabatan_golongan ("Lektor Kepala IV/a-Pembina"),
 * nama_jenis_kelas -> jenis_kelas, nama_pt -> pt_kerjasama, expired_date -> tanggal_expired.
 */
class TarifAcademiaService
{
    public function __construct(private AcademiaClient $client)
    {
    }

    /** @return array{diterima:int,tersimpan:int,dilewati:int,dihapus:int,ganda:int,contohGanda:array,halaman:int} */
    public function sinkron(): array
    {
        $semua = $this->tarik($halaman);
        if (!$semua) {
            throw new RuntimeException('Academia tidak mengembalikan data tarif; tabel tarif_honor tidak diubah.');
        }

        $baris = [];
        $dilewati = 0;
        $rincianLewat = [];
        foreach ($semua as $r) {
            $r = (array) $r;
            $m = $this->petakan($r, $alasan);
            if ($m === null) {
                $dilewati++;
                $rincianLewat[] = [
                    'alasan' => $alasan,
                    'idRefHonor' => $r['id_ref_honor'] ?? null,
                    'jenisKelas' => $r['nama_jenis_kelas'] ?? null,
                    'pt' => $r['nama_pt'] ?? null,
                    'jabatan' => trim(($r['nama_jabatan'] ?? '') . ' ' . ($r['kode_golongan'] ?? '')),
                    'honor' => $r['honor'] ?? null,
                ];
                continue;
            }
            $baris[$m['id_ref_honor']] = $m; // id sama = satu baris
        }
        if (!$baris) {
            throw new RuntimeException('Tidak ada baris tarif yang valid dari Academia; tabel tarif_honor tidak diubah.');
        }

        $dihapus = 0;
        DB::transaction(function () use ($baris, &$dihapus) {
            $now = now();
            foreach ($baris as $id => $m) {
                $ada = DB::table('tarif_honor')->where('id_ref_honor', $id)->exists();
                if ($ada) {
                    DB::table('tarif_honor')->where('id_ref_honor', $id)->update($m + ['updated_at' => $now]);
                } else {
                    DB::table('tarif_honor')->insert($m + ['created_at' => $now, 'updated_at' => $now]);
                }
            }
            // data seeder / input manual lama (tanpa id Academia) dan tarif yang sudah tidak ada di Academia dihapus.
            // Pengecualian: tarif Pascasarjana/Magister yang diinput manual (Academia belum punya tarif S2) dipertahankan.
            $dihapus = DB::table('tarif_honor')
                ->where(fn ($q) => $q->whereNull('id_ref_honor')->orWhereNotIn('id_ref_honor', array_keys($baris)))
                ->whereNot(fn ($q) => $q->whereNull('id_ref_honor')
                    ->where(fn ($w) => $w->whereRaw('lower(jenis_kelas) like ?', ['%pascasarjana%'])->orWhereRaw('lower(jenis_kelas) like ?', ['%magister%'])))
                ->delete();
        });

        // peringatan: jenis kelas + jabatan sama tetapi honor berbeda (mis. PT berbeda) -> perhitungan "tarif ganda"
        $kelompok = [];
        foreach ($baris as $m) {
            $kelompok[mb_strtolower($m['jenis_kelas'] . '|' . $m['jabatan_golongan'])][$m['honor']] = $m['jenis_kelas'] . ' / ' . $m['jabatan_golongan'];
        }
        $ganda = array_filter($kelompok, fn ($h) => count($h) > 1);

        return [
            'diterima' => count($semua),
            'tersimpan' => count($baris),
            'dilewati' => $dilewati,
            'rincianDilewati' => array_slice($rincianLewat, 0, 30),
            'dihapus' => $dihapus,
            'ganda' => count($ganda),
            'contohGanda' => array_slice(array_map(fn ($h) => reset($h), array_values($ganda)), 0, 5),
            'halaman' => $halaman,
        ];
    }

    private function tarik(?int &$halaman = null): array
    {
        $out = [];
        $totalHalaman = null;
        for ($halaman = 1; $halaman <= 50; $halaman++) {
            $json = $this->client->personalia('/ref/tarif-honor', ['page' => $halaman, 'limit' => 100]);
            $baris = AcademiaClient::barisDari($json);
            $out = array_merge($out, $baris);

            $pg = $json['data']['pagination'] ?? $json['pagination'] ?? null;
            if (is_array($pg) && isset($pg['total_pages'])) {
                $totalHalaman = (int) $pg['total_pages'];
            }
            if (!$baris || ($totalHalaman !== null ? $halaman >= $totalHalaman : count($baris) < 100)) {
                break;
            }
        }

        return $out;
    }

    private function petakan(array $r, ?string &$alasan = null): ?array
    {
        $id = trim((string) ($r['id_ref_honor'] ?? ''));
        $honor = $r['honor'] ?? null;
        $jenisKelas = trim(preg_replace('/\s+/', ' ', (string) ($r['nama_jenis_kelas'] ?? '')));
        if ($id === '') {
            $alasan = 'id_ref_honor kosong';
            return null;
        }
        if (!is_numeric($honor)) {
            $alasan = 'honor kosong / bukan angka';
            return null;
        }
        if ($jenisKelas === '') {
            $alasan = 'nama_jenis_kelas kosong';
            return null;
        }

        $jab = trim((string) ($r['nama_jabatan'] ?? ''));
        $kode = trim((string) ($r['kode_golongan'] ?? ''));
        $pangkat = trim((string) ($r['nama_pangkat'] ?? ''));
        $gol = $kode !== '' ? ($pangkat !== '' ? "$kode-$pangkat" : $kode) : '';
        $jabatanGol = trim("$jab $gol");
        if ($jabatanGol === '') {
            $alasan = 'nama_jabatan dan golongan kosong';
            return null;
        }

        $pt = trim((string) ($r['nama_pt'] ?? ''));
        // nama_pt "REGULER" = kelas reguler, bukan mitra kerja sama
        if (preg_match('/^(reguler|regular)$/i', $pt)) {
            $pt = '';
        }
        $jenis = $pt !== '' ? 'KERJASAMA'
            : (preg_match('/pascasarjana|magister/i', $jenisKelas) ? 'PASCASARJANA' : 'REGULER');
        $exp = substr(trim((string) ($r['expired_date'] ?? '')), 0, 10);

        return [
            'id_ref_honor' => $id,
            'id_jenis_kelas' => trim((string) ($r['id_jenis_kelas'] ?? '')) ?: null,
            'jenis' => $jenis,
            'pt_kerjasama' => $pt !== '' ? $pt : null,
            'kode_kerjasama' => null,
            'jenis_kelas' => $jenisKelas,
            'jabatan_golongan' => $jabatanGol,
            'honor' => (int) round((float) $honor),
            'tanggal_expired' => preg_match('/^\d{4}-\d{2}-\d{2}$/', $exp) ? $exp : null,
        ];
    }
}