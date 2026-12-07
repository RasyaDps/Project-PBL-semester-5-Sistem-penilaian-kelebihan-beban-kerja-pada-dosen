import React, { useEffect, useRef, useState } from 'react';

// Pengganti alert() dan confirm() bawaan browser: tampil sebagai kartu di tengah layar.
//
// Pemakaian:
//   import { konfirmasi, beritahu } from '../../components/Dialog';
//   if (!(await konfirmasi('Hapus data ini?', { judul: 'Hapus Data', tombolYa: 'Ya, Hapus', bahaya: true }))) return;
//   beritahu('Data tersimpan.', { tipe: 'sukses' });      // tipe: sukses | galat | info (bawaan: info)
//
// <DialogHost /> dipasang SEKALI di App.jsx. Selain itu window.alert() otomatis dialihkan ke kartu yang sama,
// jadi alert() di bagian lain aplikasi ikut tampil sebagai kartu.

let pemancar = null;
let antrean = [];

function kirim(item) {
  return new Promise((selesai) => {
    const x = { ...item, selesai };
    if (pemancar) pemancar(x);
    else antrean.push(x); // host belum terpasang: ditahan sampai terpasang
  });
}

/** @returns {Promise<boolean>} true bila pengguna menekan tombol Ya */
export function konfirmasi(pesan, opsi = {}) {
  return kirim({ jenis: 'konfirmasi', pesan: String(pesan ?? ''), ...opsi });
}

/** @returns {Promise<void>} selesai saat kartu ditutup */
export function beritahu(pesan, opsi = {}) {
  return kirim({ jenis: 'beritahu', pesan: String(pesan ?? ''), ...opsi });
}

const GAYA = {
  sukses: { ikon: 'fa-circle-check', warna: 'text-emerald-600 bg-emerald-50', judul: 'Berhasil' },
  galat: { ikon: 'fa-circle-xmark', warna: 'text-red-600 bg-red-50', judul: 'Terjadi Kesalahan' },
  info: { ikon: 'fa-circle-info', warna: 'text-[#1687F5] bg-blue-50', judul: 'Informasi' },
  tanya: { ikon: 'fa-circle-question', warna: 'text-[#1687F5] bg-blue-50', judul: 'Konfirmasi' },
  bahaya: { ikon: 'fa-triangle-exclamation', warna: 'text-red-600 bg-red-50', judul: 'Konfirmasi' },
};

export default function DialogHost() {
  const [aktif, setAktif] = useState(null);
  const tungguRef = useRef([]);
  const aktifRef = useRef(null);
  const tombolOk = useRef(null);

  const tampilkan = (x) => {
    if (aktifRef.current) {
      tungguRef.current.push(x); // satu kartu sekali tampil; sisanya antre
    } else {
      aktifRef.current = x;
      setAktif(x);
    }
  };

  const tutup = (hasil) => {
    const x = aktifRef.current;
    aktifRef.current = null;
    setAktif(null);
    if (x) x.selesai(x.jenis === 'konfirmasi' ? !!hasil : undefined);
    const berikut = tungguRef.current.shift();
    if (berikut) setTimeout(() => tampilkan(berikut), 0);
  };

  useEffect(() => {
    pemancar = tampilkan;
    const asli = window.alert;
    window.alert = (m) => {
      beritahu(m);
    };
    const tertahan = antrean;
    antrean = [];
    tertahan.forEach(tampilkan);
    return () => {
      pemancar = null;
      window.alert = asli;
    };
  }, []);

  useEffect(() => {
    if (!aktif) return undefined;
    tombolOk.current?.focus();
    const tekan = (e) => {
      if (e.key === 'Escape') tutup(false);
    };
    window.addEventListener('keydown', tekan);
    return () => window.removeEventListener('keydown', tekan);
  }, [aktif]);

  if (!aktif) return null;

  const tanya = aktif.jenis === 'konfirmasi';
  const kunci = tanya ? (aktif.bahaya ? 'bahaya' : 'tanya') : aktif.tipe && GAYA[aktif.tipe] ? aktif.tipe : 'info';
  const g = GAYA[kunci];

  return (
    <div
      className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && tutup(false)}
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-[440px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 animate-fadeIn">
        <div className="flex items-start gap-4">
          <div className={`shrink-0 w-11 h-11 rounded-full flex items-center justify-center text-[20px] ${g.warna}`}>
            <i className={`fa-solid ${g.ikon}`}></i>
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="text-[18px] font-extrabold text-slate-900 mb-1">{aktif.judul || g.judul}</h2>
            <p className="text-[14.5px] text-slate-600 font-medium leading-relaxed whitespace-pre-line break-words">{aktif.pesan}</p>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          {tanya && (
            <button
              type="button"
              onClick={() => tutup(false)}
              className="px-5 py-2.5 rounded-xl text-[14px] font-bold border border-slate-300 text-slate-700 hover:bg-slate-50 transition-colors"
            >
              {aktif.tombolBatal || 'Batal'}
            </button>
          )}
          <button
            type="button"
            ref={tombolOk}
            onClick={() => tutup(true)}
            className={`px-5 py-2.5 rounded-xl text-[14px] font-bold text-white shadow-sm transition-colors ${
              aktif.bahaya ? 'bg-red-600 hover:bg-red-700' : 'bg-[#1687F5] hover:bg-blue-600'
            }`}
          >
            {aktif.tombolYa || (tanya ? 'Ya, Lanjutkan' : 'Mengerti')}
          </button>
        </div>
      </div>
    </div>
  );
}