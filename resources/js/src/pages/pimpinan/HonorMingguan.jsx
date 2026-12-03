import { useEffect, useState } from 'react';
import { honorApi } from '../../HonorApi';
import RekapHonorMingguan from './RekapHonorMingguan';

const rp = (n) => (n === null || n === undefined ? '-' : `Rp ${Math.round(n).toLocaleString('id-ID')}`);

// Halaman Pimpinan/Keuangan: pilih semester, lihat daftar dosen, buka rekap mingguan satu dosen.
export default function HonorMingguan() {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [q, setQ] = useState('');
  const [daftar, setDaftar] = useState([]);
  const [galat, setGalat] = useState('');
  const [pilih, setPilih] = useState(null);

  useEffect(() => {
    honorApi.semester().then((s) => {
      setSemester(s);
      const terkini = s.find((x) => x.terkini) || s[0];
      if (terkini) setSmt(terkini.kode);
    }).catch((e) => setGalat(e.message));
  }, []);

  useEffect(() => {
    if (!smt) return undefined;
    const t = setTimeout(() => {
      setGalat('');
      honorApi.mingguanDaftar(smt, q).then((r) => setDaftar(r.data || [])).catch((e) => setGalat(e.message));
    }, 300);
    return () => clearTimeout(t);
  }, [smt, q]);

  if (pilih) {
    return (
      <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
        <button type="button" onClick={() => setPilih(null)} className="mb-4 font-bold text-[#1687F5]">← Kembali</button>
        <RekapHonorMingguan idSdm={pilih} smt={smt} />
      </div>
    );
  }

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
      <h1 className="text-[28px] font-extrabold text-black mb-6">Honor Mengajar per Minggu</h1>
      <div className="flex gap-3 mb-4">
        <select value={smt} onChange={(e) => setSmt(e.target.value)} className="border border-slate-300 rounded-xl px-4 py-2.5 font-medium bg-white">
          {semester.map((s) => <option key={s.kode} value={s.kode}>{s.label}</option>)}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama atau NIP"
          className="border border-slate-300 rounded-xl px-4 py-2.5 w-[260px] font-medium" />
      </div>
      {galat && <div className="mb-4 text-red-600 font-medium">{galat}</div>}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-[14px]">
          <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-700">
            <tr>
              {['Dosen', 'Jenis', 'Kelas', 'Minggu', 'Bruto', 'Pajak', 'Netto', 'Aksi'].map((h) => <th key={h} className="px-6 py-4 font-bold text-left">{h}</th>)}
            </tr>
          </thead>
          <tbody className="font-medium text-slate-700">
            {daftar.length === 0 ? (
              <tr><td colSpan="8" className="px-6 py-10 text-center text-slate-400 font-bold">Belum ada data. Jalankan sinkronisasi Academia.</td></tr>
            ) : daftar.map((d) => (
              <tr key={d.idSdm} className="border-b border-slate-100 hover:bg-slate-50">
                <td className="px-6 py-4"><div className="font-bold text-black">{d.nama}</div><div className="text-[12px] text-slate-500">NIP. {d.nip || '-'}</div></td>
                <td className="px-6 py-4">{d.jenis === 'tetap' ? 'Tetap' : d.jenis === 'partime' ? 'Part-time' : '-'}</td>
                <td className="px-6 py-4">{d.jumlahKelas}</td>
                <td className="px-6 py-4">{d.total.jumlahMinggu}</td>
                <td className="px-6 py-4">{rp(d.total.bruto)}</td>
                <td className="px-6 py-4">{rp(d.total.pph)}</td>
                <td className="px-6 py-4">{rp(d.total.netto)}</td>
                <td className="px-6 py-4">
                  <button type="button" onClick={() => setPilih(d.idSdm)} className="px-4 py-2 rounded-lg border border-slate-300 font-bold hover:bg-slate-50">Lihat Detail</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}