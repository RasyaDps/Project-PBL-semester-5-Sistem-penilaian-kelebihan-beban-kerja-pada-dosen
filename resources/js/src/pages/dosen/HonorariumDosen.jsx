import { Spinner } from '../../Memuat';
import React, { useState, useEffect } from 'react';
import { honorApi } from '../../HonorApi';
import RekapHonorMingguan from '../pimpinan/RekapHonorMingguan';

const rp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const angka = (n) => String(Math.round(Number(n) * 100) / 100).replace('.', ',');

// Rincian honorarium mengajar dosen yang sedang login: ringkasan semester + rekap per minggu + detail tiap minggu.
// Sumber data: Academia (distribusi SKS, kelas kuliah, jadwal). Server mengambil dosen dari akun login.
export default function HonorariumDosen() {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pesanError, setPesanError] = useState('');
  const [pesanKosong, setPesanKosong] = useState('');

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
    setLoading(true);
    setPesanError('');
    setPesanKosong('');
    setData(null);
    honorApi
      .mingguanSaya(smt)
      .then((d) => !batal && setData(d))
      .catch((e) => {
        if (batal) return;
        // 404 = belum ada data / akun belum terhubung: informasi biasa, bukan kegagalan
        if (e.status === 404) setPesanKosong(e.message);
        else setPesanError(e.message);
      })
      .finally(() => !batal && setLoading(false));
    return () => {
      batal = true;
    };
  }, [smt]);

  const t = data?.total;
  const status = data?.verifikasi?.status;
  const terverifikasi = status === 'terverifikasi';
  const ditolak = status === 'ditolak';

  const kartu = [
    { label: 'Total Honor Bruto', nilai: rp(t?.bruto), warna: 'text-slate-900' },
    { label: `Potongan PPh 21 (${String(data?.pphPersen ?? 0).replace('.', ',')}%)`, nilai: `-${rp(t?.pph)}`, warna: 'text-red-500' },
    { label: 'Honor Netto Diterima', nilai: rp(t?.netto), warna: 'text-emerald-600' },
    { label: 'Minggu Berhonor', nilai: `${t?.jumlahMinggu ?? 0} minggu`, warna: 'text-slate-900' },
  ];

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
      <div className="w-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Rincian Honorarium</h1>
            <p className="text-[16px] text-slate-600 font-medium">
              Rekap honor mengajar per minggu beserta detail mata kuliah dan jadwalnya.
            </p>
            {data && (
              <p className="text-[14px] text-slate-500 font-medium mt-1">
                {data.nama}
                {data.kelompok ? ` · Kelompok ${data.kelompok}` : ''}
                {data.golongan ? ` · ${data.golongan}` : ''}
                {data.jabatanFungsional ? ` · ${data.jabatanFungsional}` : ''}
                {data.sksWajib != null ? ` · SKS wajib ${angka(data.sksWajib)}` : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2 shadow-sm">
              <i className="fa-solid fa-filter text-slate-400 mr-2 text-[14px]"></i>
              <select
                value={smt}
                onChange={(e) => setSmt(e.target.value)}
                className="bg-transparent border-none text-[14px] font-bold text-slate-700 focus:outline-none cursor-pointer"
              >
                {semester.map((x) => (
                  <option key={x.kode} value={x.kode}>
                    {x.label}
                  </option>
                ))}
              </select>
            </div>

            {data &&
              (terverifikasi ? (
                <div className="flex items-center gap-2 text-green-700 bg-green-50 px-5 py-2.5 rounded-lg border border-green-300 shadow-sm">
                  <i className="fa-solid fa-check-circle text-[16px]"></i>
                  <span className="font-bold text-[15px]">Terverifikasi Keuangan</span>
                </div>
              ) : ditolak ? (
                <div className="flex items-center gap-2 text-red-600 bg-red-50 px-5 py-2.5 rounded-lg border border-red-200 shadow-sm">
                  <i className="fa-solid fa-circle-xmark text-[16px]"></i>
                  <span className="font-semibold text-[15px]">Ditolak Keuangan</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-orange-600 bg-orange-50 px-5 py-2.5 rounded-lg border border-orange-200 shadow-sm">
                  <i className="fa-solid fa-clock-rotate-left text-[16px]"></i>
                  <span className="font-semibold text-[15px]">Menunggu Verifikasi Keuangan</span>
                </div>
              ))}
          </div>
        </div>

        {pesanError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
        )}
        {ditolak && data?.verifikasi?.catatan && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">
            Catatan Keuangan: {data.verifikasi.catatan}
          </div>
        )}
        {data && data.jenis !== 'tetap' && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-[14px] font-medium px-4 py-3">
            {data.jenis === 'partime'
              ? 'Anda tercatat sebagai dosen part-time: honor mengikuti kontrak dan tidak dihitung di sini.'
              : 'NIP Anda belum terdaftar sebagai dosen tetap, sehingga honor belum dihitung.'}
          </div>
        )}

        {loading && <div className="flex justify-center py-16"><Spinner ukuran={40} label="Memuat rincian honorarium" /></div>}
        {!loading && pesanKosong && (
          <div className="rounded-2xl border border-slate-200 bg-white text-slate-500 font-medium text-[15px] px-6 py-10 text-center shadow-sm">
            {pesanKosong}
          </div>
        )}

        {data && (
          <div className="flex flex-col gap-6 w-full">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {kartu.map((k) => (
                <div key={k.label} className="bg-white border border-slate-200 rounded-2xl px-6 py-5 shadow-sm">
                  <div className="text-[13px] font-bold text-slate-500 mb-1">{k.label}</div>
                  <div className={`text-[22px] font-extrabold ${k.warna}`}>{k.nilai}</div>
                </div>
              ))}
            </div>

            {/* key=smt: komponen dimuat ulang tiap ganti semester */}
            <RekapHonorMingguan key={smt} dataAwal={data} />
          </div>
        )}
      </div>
    </div>
  );
}