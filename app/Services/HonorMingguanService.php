<?php

namespace App\Services;

use App\Services\Bkd\HonorKelasService;
use App\Services\Bkd\HonorMingguan;
use App\Services\Bkd\PenentuStatusKelas;
use Illuminate\Support\Facades\DB;

/**
 * Honor pengajaran per minggu dari Academia:
 *   distribusi_sks (sudah ditarik DistribusiSksService)  -> status tiap kelas dosen (wajib / 100% / 50%)
 *   /academia/public/kelas-kuliah?id_program_studi&id_tahun_akademik -> id kelas kuliah (dicocokkan prodi + matkul + nama kelas)
 *   /academia/public/rencana-jadwal?id_kelas_kuliah                   -> sesi pertemuan; hanya yang pengajarnya dosen ini disimpan
 */
class HonorMingguanService
{
    public function __construct(private AcademiaClient $academia)
    {
    }

    // ------------------------------------------------------------------ penarikan

    /** @return array{status:string,pesan:array,kelas:int,sesi:int} status: ok | kosong | gagal */
    public function proses(string $idSdm, string $smt, ?string $nip = null): array
    {
        $hasil = ['status' => 'ok', 'pesan' => [], 'kelas' => 0, 'sesi' => 0];
        $distribusi = DB::table('distribusi_sks')->where('id_sdm', $idSdm)->where('id_tahun_akademik', $smt)->get();
        if ($distribusi->isEmpty()) {
            $hasil['status'] = 'kosong';

            return $hasil;
        }

        try {
            $kelasProdi = [];
            foreach ($distribusi->pluck('id_program_studi')->filter()->unique() as $prodi) {
                $kelasProdi[$prodi] = $this->kelasProdi((string) $prodi, $smt);
            }

            $sesi = [];
            $sudah = []; // id kelas kuliah yang sudah ditarik jadwalnya (satu kelas bisa dipakai dua baris distribusi)
            foreach ($distribusi as $r) {
                $kunci = HonorMingguan::kunci($r->id_program_studi, $r->id_matkul, $r->nama_kelas);
                $cocok = $this->cocokkan($kelasProdi[$r->id_program_studi] ?? [], $r);
                if (!$cocok) {
                    $hasil['pesan'][] = "Kelas {$r->nama_matkul} {$r->nama_kelas} tidak ditemukan di kelas kuliah Academia.";
                    continue;
                }
                $hasil['kelas']++;
                foreach ($cocok as $k) {
                    $kk = $k['id'] . '|' . $kunci;
                    if (isset($sudah[$kk])) {
                        continue;
                    }
                    $sudah[$kk] = true;
                    foreach ($this->academia->semua('/rencana-jadwal', ['id_kelas_kuliah' => $k['id']]) as $j) {
                        $baris = $this->sesiMilikDosen($j, $idSdm, $nip);
                        if ($baris === null) {
                            continue;
                        }
                        $sesi[] = $baris + ['id_sdm' => $idSdm, 'nip' => $nip, 'id_smt' => $smt, 'id_kelas_kuliah' => $k['id'], 'kunci_kelas' => $kunci];
                    }
                }
            }
        } catch (\Throwable $e) {
            return ['status' => 'gagal', 'pesan' => [$e->getMessage()], 'kelas' => 0, 'sesi' => 0];
        }

        // hapus duplikat (kelas yang sama dari dua baris distribusi)
        $unik = [];
        foreach ($sesi as $s) {
            $unik[$s['kunci_kelas'] . '|' . $s['tanggal'] . '|' . $s['jam_kuliah']] = $s;
        }
        $sesi = array_values($unik);
        $now = now();
        foreach ($sesi as &$s) {
            $s += ['created_at' => $now, 'updated_at' => $now];
        }
        unset($s);

        DB::transaction(function () use ($idSdm, $smt, $sesi) {
            DB::table('academia_sesi')->where('id_sdm', $idSdm)->where('id_smt', $smt)->delete();
            foreach (array_chunk($sesi, 200) as $bagian) {
                DB::table('academia_sesi')->insert($bagian);
            }
        });
        $hasil['sesi'] = count($sesi);
        if (!$sesi) {
            $hasil['pesan'][] = 'Tidak ada sesi jadwal atas nama dosen ini di Academia.';
        }

        return $hasil;
    }

    /** Daftar kelas kuliah satu prodi di satu semester; memakai cache tabel academia_kelas bila masih segar. */
    private function kelasProdi(string $prodi, string $smt): array
    {
        $ada = DB::table('academia_kelas')->where('id_tahun_akademik', $smt)->where('id_program_studi', $prodi)->get();
        if ($ada->isNotEmpty()) {
            $umur = strtotime((string) now()) - strtotime((string) $ada->first()->updated_at);
            if ($umur < (int) config('academia.kelas_cache_menit', 360) * 60) {
                return array_map(fn ($r) => (array) $r, $ada->all());
            }
        }
        $rows = $this->academia->semua('/kelas-kuliah', ['id_tahun_akademik' => $smt, 'id_program_studi' => $prodi]);
        $now = now();
        $simpan = [];
        foreach ($rows as $r) {
            if (empty($r['id'])) {
                continue;
            }
            $simpan[$r['id']] = [
                'id' => $r['id'], 'id_tahun_akademik' => $smt, 'id_program_studi' => $prodi,
                'id_matkul' => $r['id_matkul'] ?? null, 'id_jenis_kelas' => $r['id_jenis_kelas'] ?? null,
                'nama_kelas' => isset($r['nama_kelas']) ? trim((string) $r['nama_kelas']) : null,
                'sks' => is_numeric($r['sks'] ?? null) ? (float) $r['sks'] : null,
                'created_at' => $now, 'updated_at' => $now,
            ];
        }
        $simpan = array_values($simpan);
        DB::transaction(function () use ($smt, $prodi, $simpan) {
            DB::table('academia_kelas')->where('id_tahun_akademik', $smt)->where('id_program_studi', $prodi)->delete();
            foreach (array_chunk($simpan, 200) as $bagian) {
                DB::table('academia_kelas')->insert($bagian);
            }
        });

        return $simpan;
    }

    /** Kelas kuliah yang cocok dengan satu baris distribusi: prodi + matkul + nama kelas (+ jenis kelas bila ada di keduanya). */
    private function cocokkan(array $kelasProdi, object $r): array
    {
        $namaKelas = mb_strtolower(trim((string) $r->nama_kelas));
        $cocok = array_values(array_filter($kelasProdi, fn ($k) => ($k['id_matkul'] ?? null) === $r->id_matkul
            && mb_strtolower(trim((string) ($k['nama_kelas'] ?? ''))) === $namaKelas));
        if (count($cocok) > 1 && $r->id_jenis_kelas) {
            $sempit = array_values(array_filter($cocok, fn ($k) => !empty($k['id_jenis_kelas']) && $k['id_jenis_kelas'] === $r->id_jenis_kelas));
            if ($sempit) {
                $cocok = $sempit;
            }
        }

        return $cocok;
    }

    /** Satu item rencana-jadwal -> baris sesi bila pengajarnya dosen ini dan statusnya dihitung; selain itu null. */
    private function sesiMilikDosen(array $j, string $idSdm, ?string $nip): ?array
    {
        $milik = false;
        foreach (array_values((array) ($j['pengajar'] ?? [])) as $p) {
            $p = (array) $p;
            if (($nip && trim((string) ($p['nip_dosen'] ?? '')) === $nip) || (($p['id_dosen'] ?? null) === $idSdm)) {
                $milik = true;
                break;
            }
        }
        if (!$milik || empty($j['tanggal'])) {
            return null;
        }
        $status = mb_strtolower(trim((string) ($j['status'] ?? '')));
        foreach ((array) config('academia.sesi_status_abaikan', []) as $x) {
            if ($x !== '' && $status !== '' && str_contains($status, mb_strtolower($x))) {
                return null;
            }
        }

        return [
            'tanggal' => substr((string) $j['tanggal'], 0, 10),
            'jam_kuliah' => isset($j['jam_kuliah']) ? (string) $j['jam_kuliah'] : null,
            'ruang' => $j['ruang'] ?? null,
            'sks' => is_numeric($j['sks'] ?? null) ? (float) $j['sks'] : null,
            'metode' => $j['metode'] ?? null,
            'status' => $j['status'] ?? null,
        ];
    }

    // ------------------------------------------------------------------ rekap (dibaca layar)

    /** Tanggal sesi paling awal pada semester itu (semua dosen yang sudah ditarik); dasar "Minggu 1". */
    public static function tanggalMulai(string $smt): ?string
    {
        $t = DB::table('academia_sesi')->where('id_smt', $smt)->get(['tanggal'])->pluck('tanggal')->map(fn ($x) => substr((string) $x, 0, 10))->sort()->first();

        return $t ?: null;
    }

    /** null bila dosen belum punya data distribusi/jadwal pada semester itu. */
    public static function rekap(string $idSdm, string $smt, float $pph, ?string $mulai = null): ?array
    {
        $distribusi = DB::table('distribusi_sks')->where('id_sdm', $idSdm)->where('id_tahun_akademik', $smt)->get();
        if ($distribusi->isEmpty()) {
            return null;
        }
        $mulai = $mulai ?: self::tanggalMulai($smt);
        $p = DB::table('pegawai')->where('id_sdm', $idSdm)->first(['nip', 'nama_pegawai', 'jabatan_fungsional', 'golongan', 'program_studi']);
        $nip = $p->nip ?? null;
        $jenis = HonorKelasService::jenisDosen($nip);

        // jabfung & golongan: snapshot semester itu bila ada, lalu data pegawai
        $snap = DB::table('dosen_semester')->where('id_sdm', $idSdm)->where('id_smt', $smt)->first(['jabatan_fungsional', 'golongan']);
        $jab = ($snap->jabatan_fungsional ?? null) ?: ($p->jabatan_fungsional ?? null);
        $gol = ($snap->golongan ?? null) ?: ($p->golongan ?? null);
        $pph = \App\Services\Bkd\PajakHonor::persen($gol, $pph); // PPh 21 menurut golongan; param = tarif cadangan

        $indeks = $jenis === 'tetap' ? HonorKelasService::muatTarif() : [];
        $kelas = [];
        foreach ($distribusi as $r) {
            $tarif = null;
            $catatan = null;
            if ($jenis !== 'tetap') {
                $catatan = $jenis === 'partime' ? 'dosen part-time: honor mengikuti kontrak' : 'NIP tidak ada di data pegawai: honor tidak dihitung';
            } elseif (!$jab) {
                $catatan = 'jabatan fungsional dosen belum ada';
            } else {
                [$tarif, $catatan] = PenentuStatusKelas::cariTarifDistribusi($indeks, $r, $jab, $gol);
                $catatan = $tarif === null ? ($catatan ?: "tarif {$r->nama_jenis_kelas} / $jab belum ada") : null;
            }
            $kelas[] = [
                'kunci' => HonorMingguan::kunci($r->id_program_studi, $r->id_matkul, $r->nama_kelas),
                'mata_kuliah' => $r->nama_matkul, 'kelas' => $r->nama_kelas, 'jenis_kelas' => $r->nama_jenis_kelas,
                'prodi' => $r->nama_program_studi, 'jurusan' => $r->nama_jurusan ?? null, 'sks' => (float) $r->sks, 'wm' => (float) $r->wm,
                's100' => (float) $r->kelebihan_sks_100, 's50' => (float) $r->kelebihan_sks_50,
                'tdk' => (float) $r->kelebihan_tidak_dibayar, 'tarif' => $tarif !== null ? (float) $tarif : null,
                'catatan_tarif' => $catatan,
            ];
        }
        // BKD akhir SISTER sebagai acuan status (SISTER menang bila berbeda dari Academia)
        $banding = ['status' => 'nonaktif', 'simpulan' => null, 'jumlahBeda' => 0, 'pesan' => [], 'daftarBeda' => []];
        if (config('honor.banding_sister', true)) {
            [$lapSister, $ajarSister] = \App\Services\Bkd\BandingSister::muat($idSdm, $smt);
            [$kelas, $banding] = \App\Services\Bkd\BandingSister::terapkan(
                $kelas, $lapSister, $ajarSister, $indeks ?: null, fn () => [$jab, $gol],
                (bool) config('honor.tahan_bila_bkd_belum_m', false),
                config('honor.status_sumber', 'academia') === 'sister'
            );
        }
        $sesi = array_map(fn ($s) => (array) $s, DB::table('academia_sesi')->where('id_sdm', $idSdm)->where('id_smt', $smt)->get()->all());
        foreach ($sesi as &$s) {
            $s['kunci'] = $s['kunci_kelas'];
        }
        unset($s);

        $hasil = $mulai ? HonorMingguan::hitung($kelas, $sesi, $mulai, $pph) : ['minggu' => [], 'total' => [
            'jumlahMinggu' => 0, 'bruto' => 0, 'pph' => 0, 'netto' => 0, 'honorDihitung' => false, 'adaTarifKosong' => false]];

        [$kel, $wajib, $maks] = HonorKelasService::kelompok($idSdm, $nip, $smt);
        $asumsiTetap = $jenis === 'tetap' && !(DB::table('pegawai')->where('id_sdm', $idSdm)->value('tipe_dosen'));
        if ($kel === null && $jenis === 'tetap') {
            // belum ada kelompok (kelompok_dosen pegawai kosong): dianggap DS
            [$kel, $wajib, $maks] = ['DS', \App\Services\Bkd\PenghitungHonor::SKS_KELOMPOK['DS'][0], \App\Services\Bkd\PenghitungHonor::SKS_KELOMPOK['DS'][1]];
        }
        $kelebihan = array_sum(array_map(fn ($k) => $k['s100'] + $k['s50'] + $k['tdk'], $kelas));
        $v = null;
        try {
            $v = DB::table('verifikasi_honor')->where('id_sdm', $idSdm)->where('id_smt', $smt)->first();
        } catch (\Throwable $e) {
            // tabel verifikasi belum ada: dianggap belum diverifikasi
        }

        return [
            'homebase' => $p->program_studi ?? null, 'asumsiTetap' => $asumsiTetap, 'kelompok' => $kel, 'sksWajib' => $wajib, 'sksMaks' => $maks, 'sksKelebihan' => $kelebihan,
            'statusVerifikasi' => \App\Services\Bkd\LaporanHonor::labelVerifikasi($v->status ?? null),
            'verifikasi' => [
                'status' => $v->status ?? 'belum',
                'label' => \App\Services\Bkd\LaporanHonor::labelVerifikasi($v->status ?? null),
                'catatan' => $v->catatan ?? null,
                'pada' => $v->diverifikasi_pada ?? null,
            ],
            'nip' => $nip, 'idSdm' => $idSdm, 'nama' => $p->nama_pegawai ?? $idSdm, 'jenis' => $jenis,
            'jabatanFungsional' => $jab, 'golongan' => $gol, 'tanggalMulai' => $mulai, 'pphPersen' => $pph,
            'jumlahKelas' => count($kelas), 'adaSesi' => (bool) $sesi, 'banding' => $banding,
        ] + $hasil;
    }
}