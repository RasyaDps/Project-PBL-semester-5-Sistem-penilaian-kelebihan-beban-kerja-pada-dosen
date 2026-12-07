import React, { useState, useEffect } from 'react';
import { honorApi } from '../../HonorApi';
import { PanelGrafik, GrafikDonat, GrafikBatang, WARNA } from '../../Grafik';

export default function DashboardSuperAdmin() {
  const [d, setD] = useState(null);
  const [pesanError, setPesanError] = useState('');

  useEffect(() => {
    honorApi.dashboardAdmin().then(setD).catch((e) => setPesanError(e.message));
  }, []);

  const kartu = [
    { bg: 'bg-purple-100', ikon: 'fa-users text-purple-600', nilai: d?.total, label: 'Total Pengguna' },
    { bg: 'bg-emerald-50', ikon: 'fa-user-check text-emerald-500', nilai: d?.aktif, label: 'Akun Aktif' },
    { bg: 'bg-red-50', ikon: 'fa-user-lock text-red-500', nilai: d?.nonaktif, label: 'Akun Nonaktif' },
  ];

  const statusAkun = d
    ? [
        { label: 'Aktif', nilai: d.aktif, warna: WARNA.hijau },
        { label: 'Nonaktif', nilai: Math.max(0, d.nonaktif - d.diblokir), warna: WARNA.abu },
        { label: 'Diblokir', nilai: d.diblokir, warna: WARNA.merah },
      ]
    : [];
  const warnaRole = [WARNA.biru, WARNA.ungu, WARNA.hijau, WARNA.kuning, WARNA.merah, WARNA.abu];
  const perRole = (d?.perRole || []).map((r, i) => ({ label: r.role, nilai: r.jumlah, warna: warnaRole[i % warnaRole.length] }));
  const aktivitas = d
    ? [
        { label: 'Login dalam 7 hari terakhir', nilai: d.login7Hari, warna: WARNA.hijau },
        { label: 'Pernah login', nilai: d.pernahLogin, warna: WARNA.biru },
        { label: 'Belum pernah login', nilai: Math.max(0, d.total - d.pernahLogin), warna: WARNA.abu },
      ]
    : [];

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
      <div className="w-full">
        <div className="mb-10">
          <h1 className="text-[28px] font-extrabold text-black mb-2">Dashboard Administrator</h1>
          <p className="text-[16px] text-slate-600 font-medium">Ringkasan status akun pengguna</p>
        </div>

        {pesanError && <div className="mb-6 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full">
          {kartu.map((k) => (
            <div key={k.label} className="bg-white rounded-2xl p-6 flex items-center gap-5 border border-slate-200 shadow-sm">
              <div className={`w-14 h-14 rounded-xl ${k.bg} flex items-center justify-center shrink-0`}>
                <i className={`fa-solid ${k.ikon} text-2xl`}></i>
              </div>
              <div>
                <div className="text-[24px] font-extrabold text-black leading-none mb-1">{k.nilai ?? '-'}</div>
                <div className="text-[15px] text-slate-500 font-medium">{k.label}</div>
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 w-full mt-6">
          <PanelGrafik judul="Status Akun" sub="Sebaran akun menurut status">
            <GrafikDonat data={statusAkun} tengah={{ nilai: d?.total ?? 0, judul: 'akun' }} />
          </PanelGrafik>
          <PanelGrafik judul="Pengguna per Role" sub="Satu pengguna dapat memiliki lebih dari satu role">
            <GrafikBatang data={perRole} format={(n) => `${n} akun`} />
          </PanelGrafik>
          <PanelGrafik judul="Aktivitas Login" sub="Berdasarkan waktu login terakhir tiap akun" className="xl:col-span-2">
            <GrafikBatang data={aktivitas} format={(n) => `${n} akun`} />
          </PanelGrafik>
        </div>
      </div>
    </div>
  );
}