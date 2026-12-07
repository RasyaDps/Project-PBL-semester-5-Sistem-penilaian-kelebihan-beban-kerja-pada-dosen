import React, { useEffect, useState } from 'react';
import { tarifHonorApi } from '../../tarifHonorApi';
import { PanelGrafik, GrafikDonat, GrafikBatang, WARNA } from '../../Grafik';

// Grafik untuk Dashboard Admin Input: sebaran tarif per jenis kelas dan hasil sinkronisasi.
// Pakai: <GrafikAdminInput riwayat={syncLogs} />
export default function GrafikAdminInput({ riwayat = [] }) {
  const [tarif, setTarif] = useState([]);

  useEffect(() => {
    tarifHonorApi.daftar().then((d) => setTarif(d.filter((t) => !t.kedaluwarsa))).catch(() => setTarif([]));
  }, []);

  const perJenis = Object.entries(
    tarif.reduce((a, t) => {
      const k = t.jenis || 'Lainnya';
      a[k] = (a[k] || 0) + 1;
      return a;
    }, {})
  ).map(([label, nilai]) => ({ label: { REGULER: 'Reguler', KERJASAMA: 'Kerja Sama', PASCASARJANA: 'Pascasarjana' }[String(label).toUpperCase()] || label, kode: label, nilai }));
  const kunci = { REGULER: WARNA.biru, KERJASAMA: WARNA.ungu, PASCASARJANA: WARNA.hijau };
  perJenis.forEach((x) => (x.warna = kunci[String(x.kode).toUpperCase().replace(/\s/g, '')] || WARNA.abu));

  const hitung = (st) => riwayat.filter((r) => r.status === st).length;
  const statusSinkron = [
    { label: 'Berhasil', nilai: hitung('berhasil'), warna: WARNA.hijau },
    { label: 'Sebagian', nilai: hitung('sebagian'), warna: WARNA.kuning },
    { label: 'Gagal', nilai: hitung('gagal'), warna: WARNA.merah },
    { label: 'Dibatalkan', nilai: hitung('dibatalkan'), warna: WARNA.abu },
  ];
  const perSumber = [
    { label: 'Academia', nilai: riwayat.filter((r) => r.sumber === 'academia').length, warna: WARNA.ungu },
    { label: 'SISTER', nilai: riwayat.filter((r) => r.sumber !== 'academia').length, warna: WARNA.biru },
  ];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 w-full mt-6">
      <PanelGrafik judul="Tarif Aktif per Jenis Kelas" sub="Jumlah baris tarif honor yang masih berlaku">
        <GrafikBatang data={perJenis} format={(n) => `${n} tarif`} />
      </PanelGrafik>
      <PanelGrafik judul="Hasil Sinkronisasi" sub={`${riwayat.length} proses terakhir (SISTER dan Academia)`}>
        <GrafikDonat data={statusSinkron} tengah={{ nilai: riwayat.length, judul: 'proses' }} />
        <div className="mt-6 pt-5 border-t border-slate-100">
          <GrafikBatang data={perSumber} format={(n) => `${n}x`} />
        </div>
      </PanelGrafik>
    </div>
  );
}