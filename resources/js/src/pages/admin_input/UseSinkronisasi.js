import { useState, useEffect, useRef } from 'react';
import { honorApi } from '../../HonorApi';

// Logika sinkronisasi BKD dari SISTER, dipakai bersama oleh dashboard.
// Berjalan per dosen (satu permintaan satu dosen) supaya progres terlihat dan tidak kena batas waktu server.
export function useSinkronisasi({ onSelesai } = {}) {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [pesanError, setPesanError] = useState('');
  const [berjalan, setBerjalan] = useState(false);
  const [progres, setProgres] = useState({ selesai: 0, total: 0, nama: '', tahap: '' });
  const [hasil, setHasil] = useState(null); // { ok, kosong, gagal[], dilewati[], dibatalkan, total, tanpaIdSdm }
  const batal = useRef(false);

  useEffect(() => {
    honorApi
      .semester()
      .then((daftar) => {
        setSemester(daftar);
        const terkini = daftar.find((s) => s.terkini) || daftar[0];
        if (terkini) setSmt(terkini.kode);
      })
      .catch((e) => setPesanError(e.message));
  }, []);

  const labelSmt = semester.find((s) => s.kode === smt)?.label || smt;

  const mulai = async () => {
    if (!smt || berjalan) return;
    if (!confirm(`Sinkronkan data BKD ${labelSmt} untuk semua pegawai yang punya id_sdm di data pegawai? Tahap 1: BKD pengajaran (honor hanya dihitung untuk dosen tetap). Tahap 2: BKD non-pengajaran dan penunjang. Proses menarik data dari SISTER dan dapat memakan waktu.`)) return;

    batal.current = false;
    setBerjalan(true);
    setPesanError('');
    setHasil(null);
    const r = {
      ok: 0, kosong: 0, gagal: [], dilewati: [], dibatalkan: false, total: 0, tanpaIdSdm: 0,
      np: { ok: 0, kosong: 0, kegiatan: 0, gagal: [] },
    };

    try {
      const { dosen, tanpaIdSdm } = await honorApi.dosenSinkron();
      r.total = dosen.length;
      r.tanpaIdSdm = tanpaIdSdm;
      // Tahap 1: BKD pengajaran (kelas, status, honor)
      const TAHAP1 = 'Tahap 1 dari 2: BKD pengajaran';
      setProgres({ selesai: 0, total: dosen.length, nama: '', tahap: TAHAP1 });
      for (let i = 0; i < dosen.length; i++) {
        if (batal.current) {
          r.dibatalkan = true;
          break;
        }
        const d = dosen[i];
        setProgres({ selesai: i, total: dosen.length, nama: d.nama, tahap: TAHAP1 });
        try {
          const x = await honorApi.prosesDosen(smt, d.nip);
          if (x.status === 'ok') r.ok += 1;
          else if (x.status === 'kosong') r.kosong += 1;
          else if (x.status === 'dilewati') r.dilewati.push({ nama: d.nama, pesan: (x.pesan || []).join('; ') });
          else r.gagal.push({ nama: d.nama, pesan: (x.pesan || []).join('; ') });
        } catch (e) {
          r.gagal.push({ nama: d.nama, pesan: e.message });
        }
      }

      // Tahap 2: BKD non-pengajaran dan penunjang (dijalankan setelah tahap 1 selesai)
      if (!r.dibatalkan) {
        const TAHAP2 = 'Tahap 2 dari 2: BKD non-pengajaran dan penunjang';
        setProgres({ selesai: 0, total: dosen.length, nama: '', tahap: TAHAP2 });
        for (let i = 0; i < dosen.length; i++) {
          if (batal.current) {
            r.dibatalkan = true;
            break;
          }
          const d = dosen[i];
          setProgres({ selesai: i, total: dosen.length, nama: d.nama, tahap: TAHAP2 });
          try {
            const x = await honorApi.prosesNonPengajaran(smt, d.nip);
            if (x.status === 'ok') {
              r.np.ok += 1;
              r.np.kegiatan += x.jumlah || 0;
            } else if (x.status === 'kosong' || x.status === 'dilewati') r.np.kosong += 1;
            else r.np.gagal.push({ nama: d.nama, pesan: (x.pesan || []).join('; ') });
          } catch (e) {
            r.np.gagal.push({ nama: d.nama, pesan: e.message });
          }
        }
      }
      setProgres((p) => ({ ...p, selesai: r.dibatalkan ? p.selesai : dosen.length, nama: '', tahap: '' }));
    } catch (e) {
      setPesanError(e.message);
      r.gagal.push({ nama: '(daftar dosen)', pesan: e.message });
    }

    // catat ke riwayat (kegagalan mencatat tidak boleh menggagalkan hasil)
    const gagalSemua = r.gagal.length + r.np.gagal.length;
    const status = r.dibatalkan ? 'dibatalkan' : gagalSemua === 0 ? 'berhasil' : r.ok + r.kosong + r.np.ok + r.np.kosong > 0 ? 'sebagian' : 'gagal';
    const pesan =
      `${r.ok} dosen berhasil, ${r.kosong} tanpa kelas, ${r.dilewati.length} dilewati, ${r.gagal.length} gagal dari ${r.total} dosen.` +
      ` Non-pengajaran/penunjang: ${r.np.ok} dosen berhasil (${r.np.kegiatan} kegiatan), ${r.np.kosong} tanpa data, ${r.np.gagal.length} gagal.` +
      ((r.gagal[0] || r.np.gagal[0]) ? ` Contoh gagal: ${(r.gagal[0] || r.np.gagal[0]).nama} (${(r.gagal[0] || r.np.gagal[0]).pesan}).` : '');
    try {
      await honorApi.catatRiwayat({
        smt, status, total: r.total, berhasil: r.ok, kosong: r.kosong,
        dilewati: r.dilewati.length, gagal: gagalSemua, pesan: pesan.slice(0, 2000),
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

  return { semester, smt, setSmt, labelSmt, pesanError, setPesanError, berjalan, progres, hasil, mulai, batalkan };
}