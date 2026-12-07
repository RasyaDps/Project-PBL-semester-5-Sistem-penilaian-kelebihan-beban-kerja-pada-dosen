import { useState, useEffect, useRef } from 'react';
import { honorApi } from '../../honorApi';
import { konfirmasi } from '../../Dialog';

// Logika sinkronisasi BKD non-pengajaran dan penunjang dari SISTER, dipakai bersama oleh dashboard.
// BKD pengajaran tidak lagi ditarik dari SISTER: honor pengajaran dihitung dari Academia (lihat useSinkronAcademia).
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
    const ya = await konfirmasi(
      `Sinkronkan BKD non-pengajaran dan penunjang ${labelSmt} dari SISTER untuk semua dosen yang punya id_sdm di data pegawai? (Data pengajaran tidak ditarik di sini; pengajaran memakai sinkronisasi Academia.) Proses dapat memakan waktu.`,
      { judul: 'Sinkronisasi SISTER', tombolYa: 'Ya, Sinkronkan' }
    );
    if (!ya) return;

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
      // BKD non-pengajaran dan penunjang
      if (!r.dibatalkan) {
        const TAHAP2 = 'BKD non-pengajaran dan penunjang';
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
            if (e.status === 401) {
              // sesi login habis: hentikan, jangan teruskan ratusan permintaan yang pasti ditolak
              setPesanError('Sesi login berakhir. Silakan login ulang, lalu jalankan sinkronisasi lagi.');
              r.dibatalkan = true;
              break;
            }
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
    const gagalSemua = r.np.gagal.length;
    const status = r.dibatalkan ? 'dibatalkan' : gagalSemua === 0 ? 'berhasil' : r.np.ok + r.np.kosong > 0 ? 'sebagian' : 'gagal';
    const contoh = r.np.gagal[0];
    const pesan =
      `Non-pengajaran/penunjang: ${r.np.ok} dosen berhasil (${r.np.kegiatan} kegiatan), ${r.np.kosong} tanpa data, ${r.np.gagal.length} gagal dari ${r.total} dosen.` +
      (contoh ? ` Contoh gagal: ${contoh.nama} (${contoh.pesan}).` : '');
    try {
      await honorApi.catatRiwayat({
        smt, status, total: r.total, berhasil: r.np.ok, kosong: r.np.kosong,
        dilewati: 0, gagal: gagalSemua, pesan: pesan.slice(0, 2000),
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