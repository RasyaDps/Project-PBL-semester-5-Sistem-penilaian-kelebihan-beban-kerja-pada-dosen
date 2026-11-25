import React from 'react';

// Bar progres + ringkasan hasil sinkronisasi (dipakai kedua dashboard)
export default function PanelSinkronisasi({ berjalan, progres, hasil, labelSmt, onBatal }) {
  const persen = progres.total ? Math.round((progres.selesai / progres.total) * 100) : 0;

  return (
    <>
      {berjalan && (
        <div className="mb-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="text-[15px] font-bold text-slate-800">Sinkronisasi {labelSmt}</div>
            <button onClick={onBatal} className="text-[13px] font-bold text-red-500 hover:text-red-700">
              Batalkan
            </button>
          </div>
          <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden">
            <div className="h-full bg-[#1687F5] transition-all" style={{ width: `${persen}%` }}></div>
          </div>
          <div className="mt-2 text-[13px] text-slate-500 font-medium">
            {progres.tahap && <b className="text-slate-700">{progres.tahap} · </b>}
            {progres.selesai} dari {progres.total} dosen ({persen}%)
            {progres.nama && <span> · memproses {progres.nama}</span>}
          </div>
        </div>
      )}

      {hasil && !berjalan && (
        <div className="mb-8 bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <div className="text-[15px] font-bold text-slate-800 mb-3">
            Hasil sinkronisasi {labelSmt} {hasil.dibatalkan && <span className="text-amber-600">(dibatalkan)</span>}
          </div>
          <div className="flex flex-wrap gap-3 text-[13px] font-bold">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Berhasil: {hasil.ok}</span>
            <span className="px-3 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200">Tanpa kelas: {hasil.kosong}</span>
            <span className="px-3 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200">Dilewati: {hasil.dilewati.length}</span>
            <span className="px-3 py-1 rounded-full bg-red-50 text-red-600 border border-red-200">Gagal: {hasil.gagal.length}</span>
          </div>
          <div className="mt-3 text-[12px] font-bold text-slate-500 uppercase tracking-wide">Non-pengajaran dan penunjang</div>
          <div className="mt-2 flex flex-wrap gap-3 text-[13px] font-bold">
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">Dosen berhasil: {hasil.np.ok}</span>
            <span className="px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200">Kegiatan tersimpan: {hasil.np.kegiatan}</span>
            <span className="px-3 py-1 rounded-full bg-slate-50 text-slate-600 border border-slate-200">Tanpa data: {hasil.np.kosong}</span>
            <span className="px-3 py-1 rounded-full bg-red-50 text-red-600 border border-red-200">Gagal: {hasil.np.gagal.length}</span>
          </div>
          {hasil.tanpaIdSdm > 0 && (
            <p className="mt-3 text-[12px] text-slate-500">
              {hasil.tanpaIdSdm} pegawai tidak punya id_sdm di data pegawai, jadi tidak ikut disinkronkan.
            </p>
          )}
          {(hasil.gagal.length > 0 || hasil.dilewati.length > 0 || hasil.np.gagal.length > 0) && (
            <ul className="mt-4 space-y-1 text-[13px] text-slate-600 max-h-48 overflow-y-auto">
              {hasil.gagal.map((x, i) => (
                <li key={`g${i}`}>
                  <b className="text-red-500">Gagal</b> · {x.nama}: {x.pesan}
                </li>
              ))}
              {hasil.np.gagal.map((x, i) => (
                <li key={`n${i}`}>
                  <b className="text-red-500">Gagal (non-pengajaran)</b> · {x.nama}: {x.pesan}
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