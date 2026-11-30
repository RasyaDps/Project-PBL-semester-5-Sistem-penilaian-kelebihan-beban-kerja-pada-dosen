import React from 'react';

// Bar progres + ringkasan hasil sinkronisasi Academia (distribusi SKS)
export default function PanelSinkronAcademia({ berjalan, progres, hasil, labelSmt, onBatal }) {
  const persen = progres.total ? Math.round((progres.selesai / progres.total) * 100) : 0;

  return (
    <>
      {berjalan && (
        <div className="mb-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[15px] font-bold text-slate-800">Sinkronisasi Academia {labelSmt}</div>
            <button onClick={onBatal} className="text-[13px] font-bold text-red-500 hover:text-red-700">
              Batalkan
            </button>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-[#7C3AED] transition-all" style={{ width: `${persen}%` }}></div>
          </div>
          <div className="mt-2 text-[13px] text-slate-500 font-medium">
            Distribusi SKS · {progres.selesai} dari {progres.total} dosen ({persen}%)
            {progres.nama && <span> · memproses {progres.nama}</span>}
          </div>
        </div>
      )}

      {hasil && !berjalan && (
        <div className="mb-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="text-[15px] font-bold text-slate-800 mb-3">
            Hasil sinkronisasi Academia {labelSmt} {hasil.dibatalkan && <span className="text-amber-600">(dihentikan)</span>}
          </div>
          <div className="flex flex-wrap gap-3 text-[13px] font-bold">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Dosen berhasil: {hasil.ok}</span>
            <span className="px-3 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200">Kelas tersimpan: {hasil.baris}</span>
            <span className="px-3 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200">Tanpa data: {hasil.kosong}</span>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Dilewati: {hasil.dilewati.length}</span>
            <span className="px-3 py-1 rounded-full bg-red-50 text-red-600 border border-red-200">Gagal: {hasil.gagal.length}</span>
          </div>
          {hasil.tanpaIdSdm > 0 && (
            <p className="mt-3 text-[12px] text-slate-500">
              {hasil.tanpaIdSdm} pegawai tidak punya id_sdm di data pegawai, jadi tidak ikut disinkronkan.
            </p>
          )}
          {(hasil.gagal.length > 0 || hasil.dilewati.length > 0) && (
            <ul className="mt-4 space-y-1 text-[13px] text-slate-600 max-h-48 overflow-y-auto">
              {hasil.gagal.map((x, i) => (
                <li key={`g${i}`}>
                  <b className="text-red-500">Gagal</b> · {x.nama}: {x.pesan}
                </li>
              ))}
              {hasil.dilewati.map((x, i) => (
                <li key={`d${i}`}>
                  <b className="text-amber-600">Dilewati</b> · {x.nama}: {x.pesan}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}