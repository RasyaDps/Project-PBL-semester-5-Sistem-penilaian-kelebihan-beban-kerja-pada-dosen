import React, { useState, useEffect, useMemo } from 'react';
import { honorApi } from '../../HonorApi';
import { perdirApi } from '../../perdirApi';
import { PanelGrafik, GrafikDonat, GrafikKolom, WARNA } from '../../Grafik';

const rp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const ringkas = (n) => {
  const v = Number(n) || 0;
  return v >= 1e6 ? `${(v / 1e6).toFixed(1).replace('.', ',')} jt` : rp(v);
};
const sks = (n) => String(Math.round((Number(n) || 0) * 100) / 100).replace('.', ',');

const tglIndo = (v) => {
  if (!v) return '';
  const d = new Date(`${v}T00:00:00`);
  return isNaN(d) ? v : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
};

export default function DashboardDosen() {
  // Perdir yang berlaku (dari Master Data > Dokumen Perdir)
  const [perdir, setPerdir] = useState([]);
  const [perdirMemuat, setPerdirMemuat] = useState(true);
  useEffect(() => {
    let batal = false;
    perdirApi
      .daftar()
      .then((r) => !batal && setPerdir((r.data || []).filter((d) => d.berlaku)))
      .catch(() => !batal && setPerdir([]))
      .finally(() => !batal && setPerdirMemuat(false));
    return () => {
      batal = true;
    };
  }, []);
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [data, setData] = useState(null);
  const [memuat, setMemuat] = useState(false);
  const [pesanKosong, setPesanKosong] = useState('');
  const [pesanError, setPesanError] = useState('');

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

  useEffect(() => {
    if (!smt) return undefined;
    let batal = false;
    setMemuat(true);
    setData(null);
    setPesanKosong('');
    setPesanError('');
    honorApi
      .mingguanSaya(smt)
      .then((d) => !batal && setData(d))
      .catch((e) => {
        if (batal) return;
        if (e.status === 404) setPesanKosong(e.message);
        else setPesanError(e.message);
      })
      .finally(() => !batal && setMemuat(false));
    return () => {
      batal = true;
    };
  }, [smt]);

  // kelas unik (satu kelas muncul di banyak minggu)
  const kelas = useMemo(() => {
    const peta = new Map();
    (data?.minggu || []).forEach((m) =>
      m.kelas.forEach((k) => {
        const id = `${k.mataKuliah}|${k.kelas}|${k.prodi}`;
        if (!peta.has(id)) peta.set(id, k);
      })
    );
    return [...peta.values()];
  }, [data]);

  const jumlah = (f) => kelas.reduce((a, k) => a + (Number(k[f]) || 0), 0);
  const totalSks = jumlah('sks');
  const lebihDiakui = jumlah('sks100') + jumlah('sks50');
  const t = data?.total;
  const status = data?.verifikasi?.status;
  const label = status === 'terverifikasi' ? 'Terverifikasi' : status === 'ditolak' ? 'Ditolak Keuangan' : 'Menunggu Verifikasi';
  const gayaStatus =
    status === 'terverifikasi'
      ? { bg: 'bg-[#ECFDF5]', ikon: 'fa-circle-check text-[#10B981]' }
      : status === 'ditolak'
      ? { bg: 'bg-red-50', ikon: 'fa-circle-xmark text-red-500' }
      : { bg: 'bg-[#FFF4E5]', ikon: 'fa-clock-rotate-left text-[#F59E0B]' };

  const perMinggu = (data?.minggu || []).map((m) => ({ label: `M${m.minggu}`, nilai: m.bruto || 0 }));
  const komposisi = [
    { label: 'Memenuhi SKS wajib', nilai: jumlah('sksWajib'), warna: WARNA.biru },
    { label: 'Kelebihan 100%', nilai: jumlah('sks100'), warna: WARNA.hijau },
    { label: 'Kelebihan 50%', nilai: jumlah('sks50'), warna: WARNA.kuning },
    { label: 'Tidak dibayar', nilai: jumlah('sksTidakDibayar'), warna: WARNA.abu },
  ];

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
      <div className="w-full">
        <div className="mb-10 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Dashboard Dosen</h1>
            <p className="text-[16px] text-slate-600 font-medium">
              Selamat datang{data?.nama ? `, ${data.nama}` : ' Dosen'}, berikut adalah ringkasan honor mengajar Anda.
            </p>
          </div>
          <div className="flex items-center bg-white border border-slate-300 rounded-xl px-3.5 py-2.5 shadow-sm">
            <i className="fa-regular fa-calendar text-slate-400 mr-2.5 text-[13px]"></i>
            <select value={smt} onChange={(e) => setSmt(e.target.value)} className="bg-transparent text-[14px] font-bold text-slate-700 focus:outline-none cursor-pointer">
              {semester.map((x) => (
                <option key={x.kode} value={x.kode}>
                  {x.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {pesanError && <div className="mb-6 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>}
        {memuat && <div className="mb-6 text-[14px] text-slate-500 font-medium">Memuat data…</div>}
        {pesanKosong && !memuat && (
          <div className="mb-6 rounded-xl border border-slate-200 bg-white text-slate-500 text-[14px] font-medium px-4 py-4">{pesanKosong}</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 w-full mb-6">
          <div className="bg-white rounded-2xl p-6 flex items-center gap-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-[60px] h-[60px] rounded-xl bg-[#EFF6FF] flex items-center justify-center shrink-0">
              <i className="fa-solid fa-users text-[#1687F5] text-[28px]"></i>
            </div>
            <div>
              <div className="text-[22px] font-extrabold text-black leading-none mb-1">{data ? `${sks(totalSks)} SKS` : '-'}</div>
              <div className="text-[15px] text-slate-500 font-medium">Total Beban Mengajar</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 flex items-center gap-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-[60px] h-[60px] rounded-xl bg-[#ECFDF5] flex items-center justify-center shrink-0">
              <i className="fa-solid fa-money-bill-wave text-[#10B981] text-[28px]"></i>
            </div>
            <div>
              <div className="text-[22px] font-extrabold text-black leading-none mb-1">{data ? `${sks(lebihDiakui)} SKS` : '-'}</div>
              <div className="text-[15px] text-slate-500 font-medium">Kelebihan SKS Diakui</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 flex items-center gap-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className="w-[60px] h-[60px] rounded-xl bg-[#F5F3FF] flex items-center justify-center shrink-0">
              <i className="fa-solid fa-wallet text-[#7C3AED] text-[26px]"></i>
            </div>
            <div className="min-w-0">
              <div className="text-[22px] font-extrabold text-black leading-none mb-1 truncate">{data ? rp(t?.netto) : '-'}</div>
              <div className="text-[15px] text-slate-500 font-medium">Honor Netto (setelah PPh)</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-6 flex items-center gap-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
            <div className={`w-[60px] h-[60px] rounded-xl ${gayaStatus.bg} flex items-center justify-center shrink-0`}>
              <i className={`fa-solid ${gayaStatus.ikon} text-[28px]`}></i>
            </div>
            <div>
              <div className="text-[18px] font-extrabold text-black leading-tight mb-1">{data ? label : '-'}</div>
              <div className="text-[15px] text-slate-500 font-medium">Status Keuangan Saat Ini</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 w-full mb-8">
          <PanelGrafik judul="Honor Bruto per Minggu" sub="Nominal honor mengajar tiap minggu perkuliahan (M1 = minggu pertama)">
            <GrafikKolom data={perMinggu} format={rp} />
            {data && <p className="mt-3 text-[12.5px] text-slate-500 font-medium">Total bruto {rp(t?.bruto)} dalam {t?.jumlahMinggu ?? 0} minggu.</p>}
          </PanelGrafik>
          <PanelGrafik judul="Komposisi SKS Mengajar" sub="Pembagian SKS pada kelas yang Anda ampu">
            <GrafikDonat data={komposisi} tengah={{ nilai: sks(totalSks), judul: 'SKS' }} format={(n) => `${sks(n)} SKS`} />
          </PanelGrafik>
        </div>

        {/* Card Informasi Perdir Aktif Saat Ini (data dari Master Data > Dokumen Perdir) */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-[52px] h-[52px] rounded-xl bg-blue-50 text-[#1687F5] flex items-center justify-center shrink-0">
              <i className="fa-solid fa-file-contract text-[24px]"></i>
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[12px] font-bold text-slate-400 uppercase tracking-wider">Landasan Hukum Perhitungan</span>
                {perdir.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full border border-green-200 bg-green-50 text-green-700 text-[11px] font-bold">Berlaku</span>
                )}
              </div>
              {perdirMemuat ? (
                <p className="text-[14px] text-slate-400 font-medium">Memuat dokumen...</p>
              ) : perdir.length === 0 ? (
                <p className="text-[14px] text-slate-500 font-medium">Belum ada dokumen Perdir yang berlaku.</p>
              ) : (
                <>
                  <h3 className="text-[17px] font-extrabold text-black">{perdir[0].nomor}</h3>
                  <p className="text-[14px] text-slate-500 font-medium">
                    {perdir[0].judul}
                    {perdir[0].tanggalPenetapan ? ` · ditetapkan ${tglIndo(perdir[0].tanggalPenetapan)}` : ''}
                  </p>
                  {perdir.length > 1 && (
                    <p className="text-[12px] text-slate-400 font-medium mt-0.5">+{perdir.length - 1} dokumen berlaku lainnya di menu Dokumen Perdir</p>
                  )}
                </>
              )}
            </div>
          </div>

          {perdir.length > 0 && (
            <a
              href={perdirApi.urlBerkas(perdir[0].id)}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-xl text-[#1687F5] font-bold hover:bg-blue-50 hover:border-[#1687F5] transition-all text-[14px] shrink-0 active:scale-95 shadow-sm"
            >
              <i className="fa-solid fa-file-pdf text-red-500 text-[16px]"></i>
              Lihat Dokumen PDF
            </a>
          )}
        </div>
      </div>
    </div>
  );
}