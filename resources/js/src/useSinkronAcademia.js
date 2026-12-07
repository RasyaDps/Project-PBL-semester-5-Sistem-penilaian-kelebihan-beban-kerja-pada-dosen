import { useState, useRef } from 'react';
import { honorApi } from './honorApi';
import { konfirmasi } from './Dialog';

// Sinkronisasi distribusi SKS dari Academia untuk semua pegawai ber-id_sdm. Satu permintaan = satu dosen.
// Periode (smt) dipakai bersama dengan sinkronisasi SISTER; hook ini hanya menjalankan prosesnya.
export function useSinkronAcademia({ smt, labelSmt, onSelesai } = {}) {
  const [pesanError, setPesanError] = useState('');
  const [berjalan, setBerjalan] = useState(false);
  const [progres, setProgres] = useState({ selesai: 0, total: 0, nama: '' });
  const [hasil, setHasil] = useState(null); // { ok, kosong, gagal[], dilewati[], dibatalkan, total, tanpaIdSdm, baris }
  const batal = useRef(false);

  const mulai = async () => {
    if (!smt || berjalan) return;
    const ya = await konfirmasi(
      `Sinkronkan distribusi SKS ${labelSmt || smt} dari Academia untuk semua pegawai yang punya id_sdm di data pegawai? Proses menarik data dari server Academia dan dapat memakan waktu.`,
      { judul: 'Sinkronisasi Academia', tombolYa: 'Ya, Sinkronkan' }
    );
    if (!ya) return;

    batal.current = false;
    setBerjalan(true);
    setPesanError('');
    setHasil(null);
    const r = { ok: 0, kosong: 0, gagal: [], dilewati: [], dibatalkan: false, total: 0, tanpaIdSdm: 0, baris: 0 };

    try {
      const { dosen, tanpaIdSdm } = await honorApi.dosenSinkron();
      r.total = dosen.length;
      r.tanpaIdSdm = tanpaIdSdm;
      setProgres({ selesai: 0, total: dosen.length, nama: '' });

      for (let i = 0; i < dosen.length; i++) {
        if (batal.current) {
          r.dibatalkan = true;
          break;
        }
        const d = dosen[i];
        setProgres({ selesai: i, total: dosen.length, nama: d.nama });
        try {
          const x = await honorApi.prosesAcademia(smt, d.nip);
          if (x.status === 'ok') {
            r.ok += 1;
            r.baris += x.jumlah || 0;
          } else if (x.status === 'kosong') r.kosong += 1;
          else if (x.status === 'dilewati') r.dilewati.push({ nama: d.nama, pesan: (x.pesan || []).join('; ') });
          else r.gagal.push({ nama: d.nama, pesan: (x.pesan || []).join('; ') });
        } catch (e) {
          if (e.status === 401) {
            setPesanError('Sesi login berakhir. Silakan login ulang, lalu jalankan sinkronisasi lagi.');
            r.dibatalkan = true;
            break;
          }
          r.gagal.push({ nama: d.nama, pesan: e.message });
        }
        // konfigurasi .env salah: semua dosen akan gagal dengan pesan sama, jadi berhenti lebih awal
        if (r.gagal.length >= 3 && r.ok === 0 && r.kosong === 0 && r.gagal.every((g) => g.pesan === r.gagal[0].pesan)) {
          setPesanError(`Dihentikan: ${r.gagal[0].pesan}`);
          r.dibatalkan = true;
          break;
        }
      }
      setProgres((p) => ({ ...p, selesai: r.dibatalkan ? p.selesai : dosen.length, nama: '' }));
    } catch (e) {
      setPesanError(e.message);
      r.gagal.push({ nama: '(daftar dosen)', pesan: e.message });
    }

    const status = r.dibatalkan ? 'dibatalkan' : r.gagal.length === 0 ? 'berhasil' : r.ok + r.kosong > 0 ? 'sebagian' : 'gagal';
    const pesan =
      `Academia: ${r.ok} dosen berhasil (${r.baris} kelas), ${r.kosong} tanpa data, ${r.dilewati.length} dilewati, ${r.gagal.length} gagal dari ${r.total} dosen.` +
      (r.gagal[0] ? ` Contoh gagal: ${r.gagal[0].nama} (${r.gagal[0].pesan}).` : '');
    try {
      await honorApi.catatRiwayat({
        smt, status, total: r.total, berhasil: r.ok, kosong: r.kosong,
        dilewati: r.dilewati.length, gagal: r.gagal.length, pesan: pesan.slice(0, 2000), sumber: 'academia',
      });
    } catch (e) {
      // diabaikan
    }

    setHasil(r);
    setBerjalan(false);
    if (onSelesai) onSelesai(r);
  };

  const batalkan = () => {
    batal.current = true;
  };

  return { pesanError, setPesanError, berjalan, progres, hasil, mulai, batalkan };
}