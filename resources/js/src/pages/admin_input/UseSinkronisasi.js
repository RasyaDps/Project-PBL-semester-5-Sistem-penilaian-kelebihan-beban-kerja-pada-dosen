import { useState, useEffect, useRef } from 'react';
import { honorApi } from "../../HonorApi";

// Logika sinkronisasi BKD dari SISTER, dipakai bersama oleh dashboard.
// Berjalan per dosen (satu permintaan satu dosen) supaya progres terlihat dan tidak kena batas waktu server.
export function useSinkronisasi({ onSelesai } = {}) {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [pesanError, setPesanError] = useState('');
  const [berjalan, setBerjalan] = useState(false);
  const [progres, setProgres] = useState({ selesai: 0, total: 0, nama: '' });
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
    if (!confirm(`Sinkronkan data BKD dan honor semua dosen untuk ${labelSmt}? Proses menarik data dari SISTER dan dapat memakan waktu.`)) return;

    batal.current = false;
    setBerjalan(true);
    setPesanError('');
    setHasil(null);
    const r = { ok: 0, kosong: 0, gagal: [], dilewati: [], dibatalkan: false, total: 0, tanpaIdSdm: 0 };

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
          const x = await honorApi.prosesDosen(smt, d.nip);
          if (x.status === 'ok') r.ok += 1;
          else if (x.status === 'kosong') r.kosong += 1;
          else if (x.status === 'dilewati') r.dilewati.push({ nama: d.nama, pesan: (x.pesan || []).join('; ') });
          else r.gagal.push({ nama: d.nama, pesan: (x.pesan || []).join('; ') });
        } catch (e) {
          r.gagal.push({ nama: d.nama, pesan: e.message });
        }
      }
      setProgres((p) => ({ ...p, selesai: r.dibatalkan ? p.selesai : dosen.length, nama: '' }));
    } catch (e) {
      setPesanError(e.message);
      r.gagal.push({ nama: '(daftar dosen)', pesan: e.message });
    }

    // catat ke riwayat (kegagalan mencatat tidak boleh menggagalkan hasil)
    const status = r.dibatalkan ? 'dibatalkan' : r.gagal.length === 0 ? 'berhasil' : r.ok + r.kosong > 0 ? 'sebagian' : 'gagal';
    const pesan =
      `${r.ok} dosen berhasil, ${r.kosong} tanpa kelas, ${r.dilewati.length} dilewati, ${r.gagal.length} gagal dari ${r.total} dosen.` +
      (r.gagal[0] ? ` Contoh gagal: ${r.gagal[0].nama} (${r.gagal[0].pesan}).` : '');
    try {
      await honorApi.catatRiwayat({
        smt, status, total: r.total, berhasil: r.ok, kosong: r.kosong,
        dilewati: r.dilewati.length, gagal: r.gagal.length, pesan: pesan.slice(0, 2000),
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