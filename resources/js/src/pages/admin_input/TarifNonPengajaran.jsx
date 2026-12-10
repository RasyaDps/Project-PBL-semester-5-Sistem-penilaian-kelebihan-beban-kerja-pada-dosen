import { Spinner } from '../../Memuat';
import React, { useState, useEffect } from 'react';
import { tarifNonPengajaranApi } from '../../tarifNonPengajaranApi';

const rupiah = (n) => Number(n || 0).toLocaleString('id-ID');

export default function TarifNonPengajaran() {
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState({ honorGolIV: '', honorGolIII: '', persen: '', expired: '' });
  const [saving, setSaving] = useState(false);
  const [pesanForm, setPesanForm] = useState('');

  const muat = async () => {
    setLoading(true);
    setPesanError('');
    try {
      setData(await tarifNonPengajaranApi.daftar());
    } catch (e) {
      setPesanError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    muat();
  }, []);

  const mulaiEdit = (r) => {
    setEditId(r.id);
    setPesanForm('');
    setForm({ honorGolIV: r.honorGolIV, honorGolIII: r.honorGolIII, persen: r.persen, expired: r.expired || '' });
  };

  const simpan = async (r) => {
    setSaving(true);
    setPesanForm('');
    try {
      await tarifNonPengajaranApi.ubah(r.id, {
        honor_gol_iv: Number(form.honorGolIV),
        honor_gol_iii: Number(form.honorGolIII),
        persen: Number(form.persen),
        tanggal_expired: form.expired || null,
      });
      setEditId(null);
      await muat();
    } catch (e) {
      const pertama = e.errors && Object.values(e.errors)[0];
      setPesanForm((pertama && pertama[0]) || e.message);
    } finally {
      setSaving(false);
    }
  };

  const ubah = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const input = 'w-28 px-2 py-1 border border-slate-300 rounded text-right text-[14px]';

  return (
    <div className="animate-fadeIn">
      <div className="mb-6">
        <h2 className="text-[18px] font-bold text-slate-800">Tarif Non-Pengajaran</h2>
        <p className="text-[13px] text-slate-500 mt-1">
          Sumber: SBM No. 23/2026 (bruto, per Gol IV dan Gol III). Dibayar bila melampaui beban BKD. Kolom % adalah porsi dari tarif.
        </p>
      </div>

      {pesanError && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[13px] font-medium">{pesanError}</div>
      )}
      {pesanForm && (
        <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[13px] font-medium">{pesanForm}</div>
      )}

      <div className="w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-max">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700">KELOMPOK</th>
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700">JENIS HONOR</th>
              {/* <th className="px-6 py-4 text-[13px] font-bold text-slate-700">ACUAN DATA SISTER</th> */}
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700">SATUAN</th>
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-right">%</th>
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-right">GOL IV (Rp)</th>
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-right">GOL III (Rp)</th>
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-center">TANGGAL EXPIRED</th>
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-center">AKSI</th>
              </tr>
            </thead>
            <tbody className="text-[14px] text-slate-700 font-medium divide-y divide-slate-100">
              {data.length === 0 ? (
                <tr>
                  <td colSpan="9" className="px-6 py-10 text-center text-slate-400 font-bold">
                    {loading ? <div className="flex justify-center py-4"><Spinner /></div> : 'Belum ada tarif.'}
                  </td>
                </tr>
              ) : (
                data.map((r) => {
                  const edit = editId === r.id;
                  return (
                    <tr key={r.id} className="hover:bg-slate-50 transition-colors align-top">
                      <td className="px-6 py-4 font-bold text-slate-900">{r.kelompok}</td>
                      <td className="px-6 py-4">
                        {r.jenisHonor}
                        {r.catatan && <div className="text-[12px] text-slate-400 font-normal mt-0.5">{r.catatan}</div>}
                      </td>
                      {/* <td className="px-6 py-4 text-slate-500 text-[13px]">{r.sumberData || '-'}</td> */}
                      <td className="px-6 py-4 text-slate-600">{r.satuan}</td>
                      <td className="px-6 py-4 text-right">
                        {edit ? <input type="number" min="0" max="100" className={input} value={form.persen} onChange={ubah('persen')} /> : `${r.persen}%`}
                      </td>
                      <td className="px-6 py-4 text-right font-extrabold text-[#1687F5]">
                        {edit ? <input type="number" min="0" className={input} value={form.honorGolIV} onChange={ubah('honorGolIV')} /> : rupiah(r.honorGolIV)}
                      </td>
                      <td className="px-6 py-4 text-right font-extrabold text-[#1687F5]">
                        {edit ? <input type="number" min="0" className={input} value={form.honorGolIII} onChange={ubah('honorGolIII')} /> : rupiah(r.honorGolIII)}
                      </td>
                      <td className="px-6 py-4 text-center text-slate-500">
                        {edit ? (
                          <input type="date" className="px-2 py-1 border border-slate-300 rounded text-[13px]" value={form.expired} onChange={ubah('expired')} />
                        ) : r.expired ? (
                          <>
                            {r.expired}
                            {r.kedaluwarsa && <span className="ml-2 px-2 py-0.5 rounded bg-red-50 text-red-500 text-[11px] font-bold">Kedaluwarsa</span>}
                          </>
                        ) : (
                          <span className="text-slate-400">Tanpa batas</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center">
                        {edit ? (
                          <div className="flex items-center justify-center gap-2">
                            <button disabled={saving} onClick={() => simpan(r)} className="px-3 py-1 rounded-lg bg-[#1687F5] text-white text-[13px] font-bold disabled:opacity-50">
                              {saving ? 'Menyimpan...' : 'Simpan'}
                            </button>
                            <button disabled={saving} onClick={() => setEditId(null)} className="px-3 py-1 rounded-lg border border-slate-300 text-slate-600 text-[13px] font-bold">
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button onClick={() => mulaiEdit(r)} className="w-8 h-8 rounded-lg text-[#1687F5] hover:bg-blue-50 transition-all active:scale-95">
                            <i className="fa-solid fa-pen"></i>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}