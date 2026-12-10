import { useEffect } from 'react';
import { honorApi } from './HonorApi';
import { konfirmasi } from './Dialog';
import { buatStore, useStore } from './sinkronStore';

// Sinkronisasi distribusi SKS dari Academia untuk semua pegawai ber-id_sdm. Satu permintaan = satu dosen.
// Periode (smt) dipakai bersama dengan sinkronisasi SISTER; hook ini hanya menjalankan prosesnya.
// Status disimpan di sinkronStore (di luar komponen) supaya progres tidak hilang saat pindah menu.

const store = buatStore('academia', {
  pesanError: '',
  berjalan: false,
  progres: { selesai: 0, total: 0, nama: '' },
  hasil: null, // { ok, kosong, gagal[], dilewati[], dibatalkan, total, tanpaIdSdm, baris }
  labelJalan: '', // periode yang sedang / terakhir diproses
});

// Berjalan di luar komponen: tetap lanjut walau halaman dashboard ditinggalkan.
async function jalankan(smt, labelSmt) {
  store.batal.current = false;
  store.set({ berjalan: true, pesanError: '', hasil: null, labelJalan: labelSmt || smt });
  const r = { ok: 0, kosong: 0, gagal: [], dilewati: [], dibatalkan: false, total: 0, tanpaIdSdm: 0, baris: 0 };

  try {
    const { dosen, tanpaIdSdm } = await honorApi.dosenSinkron();
    r.total = dosen.length;
    r.tanpaIdSdm = tanpaIdSdm;
    store.set({ progres: { selesai: 0, total: dosen.length, nama: '' } });

    for (let i = 0; i < dosen.length; i++) {
      if (store.batal.current) {
        r.dibatalkan = true;
        break;
      }
      const d = dosen[i];
      store.set({ progres: { selesai: i, total: dosen.length, nama: d.nama } });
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
          store.set({ pesanError: 'Sesi login berakhir. Silakan login ulang, lalu jalankan sinkronisasi lagi.' });
          r.dibatalkan = true;
          break;
        }
        r.gagal.push({ nama: d.nama, pesan: e.message });
      }
      // konfigurasi .env salah: semua dosen akan gagal dengan pesan sama, jadi berhenti lebih awal
      if (r.gagal.length >= 3 && r.ok === 0 && r.kosong === 0 && r.gagal.every((g) => g.pesan === r.gagal[0].pesan)) {
        store.set({ pesanError: `Dihentikan: ${r.gagal[0].pesan}` });
        r.dibatalkan = true;
        break;
      }
    }
    store.set((s) => ({ progres: { ...s.progres, selesai: r.dibatalkan ? s.progres.selesai : dosen.length, nama: '' } }));
  } catch (e) {
    store.set({ pesanError: e.message });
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

  store.set({ hasil: r, berjalan: false });
  if (store.selesai) store.selesai(r);
}

export function useSinkronAcademia({ smt, labelSmt, onSelesai } = {}) {
  const s = useStore(store);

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

  const mulai = async () => {
    if (!smt || store.get().berjalan) return;
    const ya = await konfirmasi(
      `Sinkronkan distribusi SKS ${labelSmt || smt} dari Academia untuk semua pegawai yang punya id_sdm di data pegawai? Proses menarik data dari server Academia dan dapat memakan waktu.`,
      { judul: 'Sinkronisasi Academia', tombolYa: 'Ya, Sinkronkan' }
    );
    if (!ya || store.get().berjalan) return;
    jalankan(smt, labelSmt);
  };

  const batalkan = async () => {
    if (!store.get().berjalan) return;
    const ya = await konfirmasi(
      'Yakin ingin membatalkan sinkronisasi Academia? Dosen yang sudah selesai diproses tetap tersimpan, sedangkan sisanya tidak akan ditarik.',
      { judul: 'Batalkan Sinkronisasi', tombolYa: 'Ya, Batalkan', tombolBatal: 'Lanjutkan Sinkronisasi', bahaya: true }
    );
    if (ya && store.get().berjalan) store.batal.current = true;
  };

  const setPesanError = (v) => store.set({ pesanError: v });

  return { pesanError: s.pesanError, setPesanError, berjalan: s.berjalan, progres: s.progres, hasil: s.hasil, labelJalan: s.labelJalan, mulai, batalkan };
}
