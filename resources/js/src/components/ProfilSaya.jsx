import React, { useState, useEffect } from 'react';
import { authApi } from '../AuthApi';
import { getActiveRole, getRoles } from '../Auth';

const kosong = (v) => (v === null || v === undefined || String(v).trim() === '' ? '-' : v);

export default function ProfilSaya() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');

  useEffect(() => {
    authApi
      .profil()
      .then(setData)
      .catch((e) => setPesanError(e.message))
      .finally(() => setLoading(false));
  }, []);

  // Tugas tambahan: tandai bila masa tugasnya sudah lewat
  const hariIni = new Date().toISOString().slice(0, 10);
  const tugasSelesai = data?.tugasSelesai && data.tugasSelesai < hariIni;

  // State data profil (dari data pegawai)
  const profil = {
    nama: data?.nama || '',
    role: getActiveRole() || getRoles()[0] || '',
    nip: data?.nip,
    nidn: data?.nidn,
    prodi: data?.programStudi,
    jafung: [data?.jabatanFungsional, data?.golongan ? `(${data.golongan})` : ''].filter(Boolean).join(' '),
    tugasTambahan: data?.tugasTambahan ? `${data.tugasTambahan}${tugasSelesai ? ' (sudah selesai)' : ''}` : '',
  };

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8 min-h-screen">
      <div className="w-full max-w-6xl mx-auto">
        
        {/* Tombol Kembali (Navigasi Atas) */}
        <button 
          onClick={() => window.history.back()}
          className="flex items-center gap-2.5 px-4 py-2 border border-slate-300 rounded-xl bg-white text-slate-700 font-bold hover:bg-slate-50 transition-all mb-6 shadow-sm text-[14px] cursor-pointer active:scale-95 w-fit"
        >
          <i className="fa-solid fa-arrow-left text-[#1687F5]"></i>
          <span>Kembali</span>
        </button>

        {/* Header Profil & Tombol Edit */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-[30px] font-bold text-black mb-1">Profil Saya</h1>
            <p className="text-[16px] text-slate-500 font-medium">Informasi akun dan data diri Anda</p>
          </div>

          {/* Edit profil belum tersedia */}
          {/* <button 
            disabled
            title="Edit profil belum tersedia"
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#38bdf8] text-white font-bold shadow-sm text-[14px] opacity-50 cursor-not-allowed"
          >
            <i className="fa-solid fa-user-gear text-[15px]"></i>
            <span>Edit Profil</span>
          </button> */}
        </div>

        {pesanError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
        )}

        {/* Card Utama Profil */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-8 shadow-sm">
          
          {/* Box Banner Dosen Atas */}
          <div className="bg-[#f1f5f9] rounded-2xl p-6 flex items-center gap-6 mb-8">
            <div className="w-24 h-24 rounded-full border-2 border-white shadow-sm bg-slate-200 flex items-center justify-center shrink-0">
              <i className="fa-solid fa-user text-[36px] text-slate-400"></i>
            </div>
            <div>
              <h2 className="text-[26px] font-extrabold text-black mb-1">{loading ? 'Memuat...' : kosong(profil.nama)}</h2>
              <p className="text-[18px] text-slate-400 font-medium">{profil.role}</p>
            </div>
          </div>

          {/* Sub-header Informasi Pribadi */}
          <div className="flex items-center gap-3 mb-6">
            <div className="w-6 h-6 rounded-full bg-[#1687f5] text-white flex items-center justify-center text-[12px] font-bold">
              <i className="fa-solid fa-info"></i>
            </div>
            <h3 className="text-[22px] font-extrabold text-black">Informasi Pribadi</h3>
          </div>

          {/* List Data Diri */}
          <div className="divide-y divide-slate-100">
            <div className="py-4.5 flex items-center">
              <span className="w-1/4 text-[15px] font-bold text-slate-500">Nama</span>
              <span className="w-3/4 text-[15px] font-bold text-slate-900">{kosong(profil.nama)}</span>
            </div>

            <div className="py-4.5 flex items-center">
              <span className="w-1/4 text-[15px] font-bold text-slate-500">NIP</span>
              <span className="w-3/4 text-[15px] font-bold text-slate-900">{kosong(profil.nip)}</span>
            </div>

            <div className="py-4.5 flex items-center">
              <span className="w-1/4 text-[15px] font-bold text-slate-500">NIDN</span>
              <span className="w-3/4 text-[15px] font-bold text-slate-900">{kosong(profil.nidn)}</span>
            </div>

            <div className="py-4.5 flex items-center">
              <span className="w-1/4 text-[15px] font-bold text-slate-500">Program Studi</span>
              <span className="w-3/4 text-[15px] font-bold text-slate-900">{kosong(profil.prodi)}</span>
            </div>

            <div className="py-4.5 flex items-center">
              <span className="w-1/4 text-[15px] font-bold text-slate-500">Jafung/Pangkat</span>
              <span className="w-3/4 text-[15px] font-bold text-slate-900">{kosong(profil.jafung)}</span>
            </div>

            <div className="py-4.5 flex items-center">
              <span className="w-1/4 text-[15px] font-bold text-slate-500">Tugas Tambahan</span>
              <span className="w-3/4 text-[15px] font-bold text-slate-900">{kosong(profil.tugasTambahan)}</span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}