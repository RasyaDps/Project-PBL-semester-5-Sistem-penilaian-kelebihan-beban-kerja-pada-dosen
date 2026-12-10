import { useState, useEffect } from 'react';
import { honorApi } from '../../HonorApi';
import { konfirmasi } from '../../Dialog';
import { buatStore, useStore } from '../../sinkronStore';

// Logika sinkronisasi BKD non-pengajaran dan penunjang dari SISTER, dipakai bersama oleh dashboard.
// BKD pengajaran tidak lagi ditarik dari SISTER: honor pengajaran dihitung dari Academia (lihat useSinkronAcademia).
// Berjalan per dosen (satu permintaan satu dosen) supaya progres terlihat dan tidak kena batas waktu server.
// Status disimpan di sinkronStore (di luar komponen) supaya progres tidak hilang saat pindah menu.

const store = buatStore('sister', {
  pesanError: '',
  berjalan: false,
  progres: { selesai: 0, total: 0, nama: '', tahap: '' },
  hasil: null, // { ok, kosong, gagal[], dilewati[], dibatalkan, total, tanpaIdSdm, np }
  labelJalan: '', // periode yang sedang / terakhir diproses
});

// Berjalan di luar komponen: tetap lanjut walau halaman dashboard ditinggalkan.
async function jalankan(smt, labelSmt) {
  store.batal.current = false;
  store.set({ berjalan: true, pesanError: '', hasil: null, labelJalan: labelSmt || smt });
  const r = {
    ok: 0, kosong: 0, gagal: [], dilewati: [], dibatalkan: false, total: 0, tanpaIdSdm: 0,
    np: { ok: 0, kosong: 0, kegiatan: 0, gagal: [] },
  };

  try {
    const { dosen, tanpaIdSdm } = await honorApi.dosenSinkron();
    r.total = dosen.length;
    r.tanpaIdSdm = tanpaIdSdm;
    const TAHAP = 'BKD non-pengajaran dan penunjang';
    store.set({ progres: { selesai: 0, total: dosen.length, nama: '', tahap: TAHAP } });
    for (let i = 0; i < dosen.length; i++) {
      if (store.batal.current) {
        r.dibatalkan = true;
        break;
      }
      const d = dosen[i];
      store.set({ progres: { selesai: i, total: dosen.length, nama: d.nama, tahap: TAHAP } });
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
          store.set({ pesanError: 'Sesi login berakhir. Silakan login ulang, lalu jalankan sinkronisasi lagi.' });
          r.dibatalkan = true;
          break;
        }
        r.np.gagal.push({ nama: d.nama, pesan: e.message });
      }
    }
    store.set((s) => ({ progres: { ...s.progres, selesai: r.dibatalkan ? s.progres.selesai : dosen.length, nama: '', tahap: '' } }));
  } catch (e) {
    store.set({ pesanError: e.message });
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

  store.set({ hasil: r, berjalan: false });
  if (store.selesai) store.selesai(r);
}

export function useSinkronisasi({ onSelesai } = {}) {
  const s = useStore(store);
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [galatSemester, setGalatSemester] = useState('');

  useEffect(() => {
    honorApi
      .semester()
      .then((daftar) => {
        setSemester(daftar);
        const terkini = daftar.find((x) => x.terkini) || daftar[0];
        if (terkini) setSmt(terkini.kode);
      })
      .catch((e) => setGalatSemester(e.message));
  }, []);

  // callback terbaru dari komponen yang sedang tampil; dilepas saat komponen dibongkar
  useEffect(() => {
    store.selesai = onSelesai || null;
  });
  useEffect(
    () => () => {
      store.selesai = null;
    },
    []
  );

  const labelSmt = semester.find((x) => x.kode === smt)?.label || smt;

  const mulai = async () => {
    if (!smt || store.get().berjalan) return;
    const ya = await konfirmasi(
      `Sinkronkan BKD non-pengajaran dan penunjang ${labelSmt} dari SISTER untuk semua dosen yang punya id_sdm di data pegawai? (Data pengajaran tidak ditarik di sini; pengajaran memakai sinkronisasi Academia.) Proses dapat memakan waktu.`,
      { judul: 'Sinkronisasi SISTER', tombolYa: 'Ya, Sinkronkan' }
    );
    if (!ya || store.get().berjalan) return;
    jalankan(smt, labelSmt);
  };

  const batalkan = async () => {
    if (!store.get().berjalan) return;
    const ya = await konfirmasi(
      'Yakin ingin membatalkan sinkronisasi SISTER? Dosen yang sudah selesai diproses tetap tersimpan, sedangkan sisanya tidak akan ditarik.',
      { judul: 'Batalkan Sinkronisasi', tombolYa: 'Ya, Batalkan', tombolBatal: 'Lanjutkan Sinkronisasi', bahaya: true }
    );
    if (ya && store.get().berjalan) store.batal.current = true;
  };

  return {
    semester, smt, setSmt, labelSmt,
    pesanError: s.pesanError || galatSemester,
    setPesanError: (v) => store.set({ pesanError: v }),
    berjalan: s.berjalan, progres: s.progres, hasil: s.hasil, labelJalan: s.labelJalan, mulai, batalkan,
  };
}
