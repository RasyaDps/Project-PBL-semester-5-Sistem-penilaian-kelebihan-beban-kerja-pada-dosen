import { Spinner } from '../../Memuat';
import React, { useState, useEffect, useMemo } from 'react';
import { honorApi } from '../../HonorApi';
import { PanelGrafik, GrafikDonat, GrafikBatang, GrafikBatangTegak, WARNA } from '../../Grafik';
import { susunPerJurusan } from '../../rekapHonorUtil';

const rp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
// singkat untuk label grafik: 1,2 jt / 3,4 M
const ringkas = (n) => {
  const v = Number(n) || 0;
  if (v >= 1e9) return `Rp ${(v / 1e9).toFixed(1).replace('.', ',')} M`;
  if (v >= 1e6) return `Rp ${(v / 1e6).toFixed(1).replace('.', ',')} jt`;
  return rp(v);
};

// Dashboard Pimpinan dan Keuangan: ringkasan dosen, nominal honor yang sudah diverifikasi, dan status verifikasi.
// Progres verifikasi: nominal yang sudah diverifikasi dibanding total seluruh honor pada periode itu.
function ProgresVerifikasi({ data, memuat, galat }) {
  if (memuat) return <div className="flex justify-center py-6"><Spinner ukuran={28} /></div>;
  if (galat || !data) return <p className="text-[13px] text-slate-400 font-medium">Total seluruh honor belum dapat dimuat.</p>;

  const persen = Math.min(100, Math.max(0, Number(data.persen) || 0));
  const format = (n) => String(n).replace('.', ',');
  return (
    <div>
      <div className="flex items-baseline justify-between mb-2">
        <span className="text-[14px] font-bold text-slate-800">Progres Verifikasi Honor</span>
        <span className="text-[20px] font-extrabold text-emerald-600">{format(persen)}%</span>
      </div>
      <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={persen} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-emerald-500 transition-all duration-500" style={{ width: `${persen}%` }}></div>
      </div>
      <p className="mt-3 text-[13.5px] text-slate-600 font-medium leading-relaxed">
        <span className="font-extrabold text-slate-900">{rp(data.terverifikasi)}</span> sudah diverifikasi dari total honor{' '}
        <span className="font-extrabold text-slate-900">{rp(data.semua)}</span>
      </p>
      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-slate-500 font-medium">
        <span className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>Terverifikasi {ringkas(data.terverifikasi)}</span>
        <span className="inline-flex items-center gap-2"><span className="w-2.5 h-2.5 rounded-full bg-slate-300"></span>Belum diverifikasi {ringkas(data.belum)}</span>
      </div>
    </div>
  );
}

export default function DashboardPengawasan() {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [ringkasan, setRingkasan] = useState(null);
  const [rekap, setRekap] = useState([]);
  const [memuat, setMemuat] = useState(false);
  const [totalSemua, setTotalSemua] = useState(null); // { semua, terverifikasi, belum, persen }
  const [memuatTotal, setMemuatTotal] = useState(false);
  const [galatTotal, setGalatTotal] = useState(false);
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
    setPesanError('');
    Promise.all([honorApi.dashboardRingkasan(smt), honorApi.rekapHonor(smt)])
      .then(([r, rk]) => {
        if (batal) return;
        setRingkasan(r);
        setRekap(Array.isArray(rk.data) ? rk.data : []);
      })
      .catch((e) => !batal && setPesanError(e.message))
      .finally(() => !batal && setMemuat(false));
    return () => {
      batal = true;
    };
  }, [smt]);

  // total seluruh honor dihitung terpisah (lebih berat) supaya dashboard lain tidak ikut menunggu
  useEffect(() => {
    if (!smt) return undefined;
    let batal = false;
    setMemuatTotal(true);
    setGalatTotal(false);
    honorApi
      .dashboardTotalHonor(smt)
      .then((d) => !batal && setTotalSemua(d))
      .catch(() => !batal && (setTotalSemua(null), setGalatTotal(true)))
      .finally(() => !batal && setMemuatTotal(false));
    return () => {
      batal = true;
    };
  }, [smt]);

  const totalHonor = useMemo(() => rekap.reduce((a, r) => a + (r.bruto || 0), 0), [rekap]);
  const totalPeng = useMemo(() => rekap.reduce((a, r) => a + (r.pengajaran || 0), 0), [rekap]);
  const totalNon = useMemo(() => rekap.reduce((a, r) => a + (r.nonPengajaran || 0), 0), [rekap]);
  const perJurusan = useMemo(
    () =>
      susunPerJurusan(rekap)
        .map((k) => ({ label: k.nama.replace(/^Jurusan /, ''), nilai: k.bruto, warna: WARNA.biru }))
        .sort((a, b) => b.nilai - a.nilai),
    [rekap]
  );

  const r = ringkasan;
  const kartu = [
    { ikon: SVG_DOSEN, bg: 'bg-[#EFF6FF]', nilai: r ? r.totalDosen : '-', label: 'Total Dosen (aktif)' },
    { ikon: SVG_HONOR, bg: 'bg-[#ECFDF5]', nilai: r ? rp(totalHonor) : '-', label: 'Honor Terverifikasi' },
    { ikon: SVG_TUNGGU, bg: 'bg-[#FFF4E5]', nilai: r ? `${r.menunggu} Data` : '-', label: 'Menunggu Verifikasi' },
    { ikon: SVG_SELESAI, bg: 'bg-[#EFF6FF]', nilai: r ? `${r.terverifikasi} Data` : '-', label: 'Selesai Diverifikasi' },
  ];

  const statusDonat = r
    ? [
        { label: 'Terverifikasi', nilai: r.terverifikasi, warna: WARNA.hijau },
        { label: 'Menunggu', nilai: r.menunggu, warna: WARNA.kuning },
        { label: 'Ditolak', nilai: r.ditolak, warna: WARNA.merah },
      ]
    : [];
  const perJenis = r
    ? [
        { label: 'Pengajaran: terverifikasi', nilai: r.pengajaran.terverifikasi, warna: WARNA.hijau },
        { label: 'Pengajaran: menunggu', nilai: r.pengajaran.menunggu, warna: WARNA.kuning },
        { label: 'Non-pengajaran: terverifikasi', nilai: r.nonPengajaran.terverifikasi, warna: WARNA.hijau },
        { label: 'Non-pengajaran: menunggu', nilai: r.nonPengajaran.menunggu, warna: WARNA.kuning },
      ]
    : [];
  const komposisi = [
    { label: 'Honor Pengajaran', nilai: totalPeng, warna: WARNA.biru },
    { label: 'Honor Non-Pengajaran', nilai: totalNon, warna: WARNA.ungu },
  ];
  const labelSmt = semester.find((s) => s.kode === smt)?.label || smt;

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
      <div className="w-full">
        <div className="mb-8 flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Dashboard Pengawasan</h1>
            <p className="text-[15px] text-slate-600 font-medium">Selamat datang, berikut adalah ringkasan sistem hari ini.</p>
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 w-full">
          {kartu.map((k) => (
            <div key={k.label} className="bg-white rounded-2xl p-6 flex items-center gap-5 border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
              <div className={`w-[60px] h-[60px] rounded-xl ${k.bg} flex items-center justify-center shrink-0`} dangerouslySetInnerHTML={{ __html: k.ikon }} />
              <div className="min-w-0">
                <div className="text-[22px] font-extrabold text-black leading-none mb-1 truncate">{k.nilai}</div>
                <div className="text-[14px] text-slate-500 font-medium">{k.label}</div>
              </div>
            </div>
          ))}
        </div>

        {memuat && <div className="mt-6 flex justify-center"><Spinner ukuran={28} /></div>}

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 w-full mt-6">
          <PanelGrafik judul="Status Verifikasi Keuangan" sub={`Pengajaran dan non-pengajaran, ${labelSmt}`}>
            <GrafikDonat data={statusDonat} tengah={{ nilai: r ? r.terverifikasi + r.menunggu + r.ditolak : 0, judul: 'data honor' }} />
            <div className="mt-6 pt-5 border-t border-slate-100">
              <GrafikBatang data={perJenis} format={(n) => `${n} dosen`} />
            </div>
          </PanelGrafik>

          <PanelGrafik judul="Komposisi Honor Terverifikasi" sub={`Total ${rp(totalHonor)}`}>
            <GrafikDonat data={komposisi} tengah={{ nilai: ringkas(totalHonor), judul: 'total bruto' }} format={ringkas} />
            <div className="mt-6 pt-5 border-t border-slate-100">
              <ProgresVerifikasi data={totalSemua} memuat={memuatTotal} galat={galatTotal} />
            </div>
          </PanelGrafik>

          <PanelGrafik judul="Honor Terverifikasi per Jurusan" sub="Total bruto yang sudah disetujui Keuangan" className="xl:col-span-2">
            <GrafikBatangTegak data={perJurusan} format={ringkas} />
          </PanelGrafik>
        </div>
      </div>
    </div>
  );
}

// ikon asli desain dashboard
const SVG_DOSEN = `<svg width="30" height="22" viewBox="0 0 41 29" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M20.5 0C22.0858 0 23.6066 0.737498 24.7279 2.05025C25.8492 3.36301 26.4792 5.14348 26.4792 7C26.4792 8.85652 25.8492 10.637 24.7279 11.9497C23.6066 13.2625 22.0858 14 20.5 14C18.9142 14 17.3934 13.2625 16.2721 11.9497C15.1508 10.637 14.5208 8.85652 14.5208 7C14.5208 5.14348 15.1508 3.36301 16.2721 2.05025C17.3934 0.737498 18.9142 0 20.5 0ZM8.54167 5C9.49833 5 10.3867 5.3 11.1554 5.84C10.8992 8.7 11.6167 11.54 13.0858 13.76C12.2317 15.68 10.5233 17 8.54167 17C7.18243 17 5.87887 16.3679 4.91774 15.2426C3.95662 14.1174 3.41667 12.5913 3.41667 11C3.41667 9.4087 3.95662 7.88258 4.91774 6.75736C5.87887 5.63214 7.18243 5 8.54167 5ZM32.4583 5C33.8176 5 35.1211 5.63214 36.0823 6.75736C37.0434 7.88258 37.5833 9.4087 37.5833 11C37.5833 12.5913 37.0434 14.1174 36.0823 15.2426C35.1211 16.3679 33.8176 17 32.4583 17C30.4767 17 28.7683 15.68 27.9142 13.76C29.403 11.5085 30.0943 8.67232 29.8446 5.84C30.6133 5.3 31.5017 5 32.4583 5ZM9.39583 25.5C9.39583 21.36 14.3671 18 20.5 18C26.6329 18 31.6042 21.36 31.6042 25.5V29H9.39583V25.5ZM0 29V26C0 23.22 3.22875 20.88 7.60208 20.2C6.59417 21.56 5.97917 23.44 5.97917 25.5V29H0ZM41 29H35.0208V25.5C35.0208 23.44 34.4058 21.56 33.3979 20.2C37.7712 20.88 41 23.22 41 26V29Z" fill="#1687F5"/>
              </svg>`;
const SVG_HONOR = `<svg width="26" height="23" viewBox="0 0 36 31" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M0 26.4863V5.16688C0 3.57188 1.65688 2.51313 3.18313 2.96688C9.2125 4.76813 13.475 3.34501 17.765 1.91501C22.1994 0.436883 26.6613 -1.04812 33.1169 1.01438C34.3888 1.42001 35.2 2.65063 35.2 3.99126V25.3106C35.2 26.9056 33.5431 27.9644 32.0238 27.5106C25.9944 25.7094 21.725 27.1325 17.4419 28.5625C13.0075 30.0406 8.54563 31.5256 2.09 29.4631C0.818125 29.0575 0.0068749 27.8269 0.0068749 26.4863H0ZM23.1 15.2388C23.1 11.595 20.6388 8.63876 17.6 8.63876C14.5613 8.63876 12.1 11.595 12.1 15.2388C12.1 18.8825 14.5613 21.8388 17.6 21.8388C20.6388 21.8388 23.1 18.8825 23.1 15.2388ZM8.25 26.0738C8.5525 26.0738 8.79313 25.8125 8.745 25.5169C8.42875 23.6056 6.88875 22.1138 4.95 21.8731C4.6475 21.8388 4.4 22.0863 4.4 22.3888V25.1319C4.4 25.3794 4.565 25.5994 4.8125 25.6613C6.04313 25.95 7.17063 26.0806 8.25 26.0806V26.0738ZM30.1469 22.5606C30.4906 22.6156 30.8 22.3544 30.8 22.0106V19.0819C30.8 18.7794 30.5525 18.525 30.25 18.5663C28.5175 18.7794 27.0944 20.0031 26.5925 21.6325C26.4963 21.9556 26.7506 22.2581 27.0875 22.265C28.0638 22.2925 29.0813 22.3819 30.14 22.5606H30.1469ZM30.8 8.08876V5.34563C30.8 5.09813 30.6281 4.87813 30.3875 4.81626C29.1569 4.52751 28.0294 4.39688 26.95 4.39688C26.6475 4.39688 26.4069 4.65813 26.455 4.95376C26.7712 6.86501 28.3113 8.35688 30.25 8.59751C30.5525 8.63188 30.8 8.38438 30.8 8.08188V8.08876ZM8.6075 8.83813C8.70375 8.51501 8.44938 8.21251 8.1125 8.20563C7.13625 8.17813 6.11875 8.08876 5.06 7.91001C4.71625 7.85501 4.40688 8.11626 4.40688 8.46001L4.4 11.3888C4.4 11.6913 4.6475 11.9456 4.95 11.9044C6.6825 11.6913 8.10563 10.4675 8.6075 8.83813Z" fill="#10B981"/>
              </svg>`;
const SVG_TUNGGU = `<svg width="24" height="24" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M33.9957 16.9688V17.0014C33.9957 26.3897 26.3854 34 16.9972 34C13.1006 34.0059 9.32137 32.6674 6.29708 30.2104L6.32825 30.2359C6.14888 30.0909 6.00206 29.9097 5.89734 29.7041C5.79263 29.4986 5.73237 29.2733 5.72047 29.0429C5.70858 28.8125 5.74532 28.5822 5.82832 28.367C5.91131 28.1517 6.03869 27.9564 6.20217 27.7936L6.97425 27.0215C7.25877 26.7334 7.63966 26.5604 8.04385 26.5359C8.44805 26.5113 8.84708 26.6368 9.16442 26.8883L9.16158 26.8855C11.3879 28.6571 14.1506 29.6188 16.9957 29.6126C19.0538 29.6126 21.0805 29.109 22.8991 28.1457C24.7178 27.1825 26.2731 25.7888 27.4294 24.0863C28.5857 22.3839 29.3078 20.4243 29.5327 18.3786C29.7577 16.333 29.4786 14.2633 28.7199 12.3503C27.9612 10.4372 26.7459 8.73888 25.18 7.40344C23.6142 6.068 21.7453 5.13602 19.7364 4.68881C17.7276 4.24161 15.6399 4.29276 13.6554 4.83781C11.6708 5.38286 9.84985 6.40524 8.35125 7.81576L8.35833 7.8101L11.8377 11.2894C11.9909 11.4429 12.0953 11.6383 12.1374 11.851C12.1796 12.0637 12.1578 12.2842 12.0747 12.4845C11.9916 12.6848 11.851 12.856 11.6706 12.9764C11.4902 13.0968 11.2782 13.161 11.0613 13.1608H1.0965C0.80569 13.1608 0.526791 13.0453 0.321157 12.8397C0.115524 12.6341 0 12.3552 0 12.0643V2.09951C0.000560441 1.88295 0.0651546 1.67139 0.185656 1.49145C0.306158 1.31151 0.477184 1.17122 0.677219 1.08824C0.877253 1.00526 1.09736 0.983285 1.30985 1.02509C1.52234 1.0669 1.71772 1.17061 1.87142 1.32318L5.25583 4.7076C8.41545 1.68111 12.6233 -0.00580534 16.9986 1.50115e-05C26.3755 1.50115e-05 33.9802 7.59335 33.9972 16.966V16.9674L33.9957 16.9688ZM21.5957 22.3678L22.2686 21.5022C22.5365 21.1584 22.6568 20.7223 22.6032 20.2897C22.5495 19.8572 22.3262 19.4637 21.9824 19.1958L21.9782 19.193L19.1887 17.0227V9.87135C19.1887 8.96326 18.4521 8.22518 17.5426 8.22518H16.4461C15.538 8.22518 14.7999 8.96185 14.7999 9.87135V19.1647L19.2837 22.6511C19.4535 22.7846 19.6481 22.8832 19.8561 22.9415C20.0642 22.9997 20.2816 23.0163 20.4961 22.9904C20.7106 22.9644 20.9179 22.8965 21.106 22.7904C21.2942 22.6843 21.4596 22.5421 21.5928 22.372L21.5957 22.3678Z" fill="#F59E0B"/>
              </svg>`;
const SVG_SELESAI = `<svg width="34" height="34" viewBox="0 0 34 34" fill="none" xmlns="http://www.w3.org/2000/svg">
                <path d="M32.5833 17L29.1267 13.0616L29.6083 7.84831L24.4942 6.68664L21.8167 2.18164L17 4.24997L12.1833 2.18164L9.50584 6.68664L4.39167 7.83414L4.87334 13.0475L1.41667 17L4.87334 20.9383L4.39167 26.1658L9.50584 27.3275L12.1833 31.8325L17 29.75L21.8167 31.8183L24.4942 27.3133L29.6083 26.1516L29.1267 20.9383L32.5833 17ZM14.1667 24.0833L8.5 18.4166L10.4975 16.4191L14.1667 20.0741L23.5025 10.7383L25.5 12.75L14.1667 24.0833Z" fill="#1687F5"/>
              </svg>`;