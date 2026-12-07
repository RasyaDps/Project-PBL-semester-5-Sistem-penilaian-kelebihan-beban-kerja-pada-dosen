import React from 'react';
import PerdirPanel from '../admin_input/PerdirPanel';

// Menu Dosen: hanya melihat / mengunduh dokumen Perdir (tanpa tombol unggah, ubah, hapus).
export default function DokumenPerdirDosen() {
  return (
    <div className="p-6 max-w-[1400px] mx-auto">
      <div className="mb-6">
        <h1 className="text-[24px] font-extrabold text-slate-900">Dokumen Perdir</h1>
        <p className="text-[14px] text-slate-500 font-medium mt-1">
          Peraturan Direktur yang menjadi dasar perhitungan honorarium. Dokumen hanya dapat dilihat dan diunduh.
        </p>
      </div>
      <PerdirPanel hanyaLihat />
    </div>
  );
}