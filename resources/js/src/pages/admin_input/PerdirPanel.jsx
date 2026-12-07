import React, { useEffect, useState, useCallback } from 'react';
import { perdirApi } from '../../perdirApi';
import { konfirmasi, beritahu } from '../../Dialog';

// Dipakai di Master Data (bisa kelola) dan menu Dosen (hanyaLihat). Hak kelola tetap diputuskan server.
const KOSONG = { nomor: '', judul: '', tanggalPenetapan: '', berlaku: true, berkas: null };
const AKSI = {
  unggah: { label: 'Unggah', warna: 'text-green-700 bg-green-50 border-green-200' },
  ganti_file: { label: 'Ganti PDF', warna: 'text-blue-700 bg-blue-50 border-blue-200' },
  ubah: { label: 'Ubah data', warna: 'text-amber-700 bg-amber-50 border-amber-200' },
  status: { label: 'Status', warna: 'text-purple-700 bg-purple-50 border-purple-200' },
  hapus: { label: 'Hapus', warna: 'text-red-700 bg-red-50 border-red-200' },
};
const tgl = (v) => {
  if (!v) return '-';
  const d = new Date(String(v).replace(' ', 'T'));
  return isNaN(d) ? String(v) : d.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
};
const waktu = (v) => {
  const d = new Date(String(v).replace(' ', 'T'));
  return isNaN(d) ? String(v || '-') : d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
};
const ukuran = (b) => (b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(b / 1024)) + ' KB');

export default function PerdirPanel({ hanyaLihat = false }) {
  const [data, setData] = useState([]);
  const [bolehKelola, setBolehKelola] = useState(false);
  const [loading, setLoading] = useState(true);
  const [galat, setGalat] = useState('');

  const [form, setForm] = useState(null); // null = tertutup; {id?, ...}
  const [saving, setSaving] = useState(false);
  const [pesanForm, setPesanForm] = useState('');

  const [lihat, setLihat] = useState(null); // dokumen yang sedang dipratinjau
  const [riwayat, setRiwayat] = useState(null); // {judul, baris}

  const kelola = bolehKelola && !hanyaLihat;

  const muat = useCallback(async () => {
    setLoading(true);
    setGalat('');
    try {
      const r = await perdirApi.daftar();
      setData(r.data || []);
      setBolehKelola(!!r.bolehKelola);
    } catch (e) {
      setGalat(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    muat();
  }, [muat]);

  const buka = (d) =>
    setForm(
      d
        ? { id: d.id, nomor: d.nomor, judul: d.judul, tanggalPenetapan: d.tanggalPenetapan || '', berlaku: d.berlaku, berkas: null, namaFile: d.namaFile }
        : { ...KOSONG }
    );

  const simpan = async (e) => {
    e.preventDefault();
    setPesanForm('');
    if (!form.id && !form.berkas) return setPesanForm('File PDF wajib dipilih.');
    setSaving(true);
    try {
      if (form.id) await perdirApi.ubah(form.id, form);
      else await perdirApi.tambah(form);
      setForm(null);
      await muat();
      beritahu(form.id ? 'Dokumen Perdir diperbarui.' : 'Dokumen Perdir berhasil diunggah.', { tipe: 'sukses' });
    } catch (err) {
      setPesanForm(err.message);
    } finally {
      setSaving(false);
    }
  };

  const hapus = async (d) => {
    const ya = await konfirmasi(`Hapus dokumen ${d.nomor}? File PDF akan dihapus, riwayatnya tetap tersimpan.`, {
      judul: 'Hapus Dokumen Perdir',
      tombolYa: 'Hapus',
      bahaya: true,
    });
    if (!ya) return;
    try {
      await perdirApi.hapus(d.id);
      await muat();
    } catch (err) {
      beritahu(err.message, { tipe: 'galat' });
    }
  };

  const bukaRiwayat = async (d) => {
    setRiwayat({ judul: `${d.nomor} - ${d.judul}`, baris: null });
    try {
      setRiwayat({ judul: `${d.nomor} - ${d.judul}`, baris: await perdirApi.riwayat(d.id) });
    } catch (err) {
      setRiwayat(null);
      beritahu(err.message, { tipe: 'galat' });
    }
  };

  const orang = (o) => (o && (o.nama || o.nip)) || '-';

  return (
    <div>
      <div className="flex justify-between items-center mb-6 flex-wrap gap-3">
        <h2 className="text-[18px] font-bold text-slate-800">Daftar Dokumen Hukum</h2>
        {kelola && (
          <button
            onClick={() => buka(null)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-[14px] bg-[#1687F5] hover:bg-blue-600 text-white transition-all shadow-sm active:scale-95"
          >
            <i className="fa-solid fa-cloud-arrow-up"></i>
            Upload Perdir Baru
          </button>
        )}
      </div>

      {galat && <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[14px] font-medium">{galat}</div>}

      <div className="w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-max">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {['NOMOR PERATURAN', 'JUDUL DOKUMEN', 'TANGGAL PENETAPAN', 'FILE LAMPIRAN', 'DIUBAH OLEH'].map((h) => (
                  <th key={h} className="px-6 py-4 text-[13px] font-bold text-slate-700">{h}</th>
                ))}
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-center">STATUS</th>
                <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-center">AKSI</th>
              </tr>
            </thead>
            <tbody className="text-[14px] text-slate-700 font-medium divide-y divide-slate-100">
              {loading && (
                <tr><td colSpan={7} className="px-6 py-10 text-center text-slate-400">Memuat dokumen...</td></tr>
              )}
              {!loading && data.length === 0 && (
                <tr><td colSpan={7} className="px-6 py-10 text-center text-slate-400">Belum ada dokumen Perdir.</td></tr>
              )}
              {data.map((d) => (
                <tr key={d.id} className={`hover:bg-slate-50 transition-colors ${d.berlaku ? '' : 'bg-slate-50/50'}`}>
                  <td className={`px-6 py-4 font-extrabold ${d.berlaku ? 'text-slate-900' : 'text-slate-500'}`}>{d.nomor}</td>
                  <td className="px-6 py-4 text-slate-600 max-w-[320px]">{d.judul}</td>
                  <td className="px-6 py-4 text-slate-500">{tgl(d.tanggalPenetapan)}</td>
                  <td className="px-6 py-4">
                    <button onClick={() => setLihat(d)} className="inline-flex items-center gap-2 text-[#1687F5] font-bold hover:underline text-left">
                      <i className="fa-solid fa-file-pdf text-red-500"></i>
                      <span className="max-w-[220px] truncate">{d.namaFile}</span>
                    </button>
                    <div className="text-[12px] text-slate-400">{ukuran(d.ukuran)}</div>
                  </td>
                  <td className="px-6 py-4 text-[13px]">
                    <div className="font-bold text-slate-700">{orang(d.diubahOleh)}</div>
                    <div className="text-slate-400">{waktu(d.diubahPada)}</div>
                    {d.diunggahOleh?.nip && d.diunggahOleh.nip !== d.diubahOleh?.nip && (
                      <div className="text-slate-400">Diunggah: {orang(d.diunggahOleh)}</div>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <span
                      className={`inline-flex px-3 py-1 rounded-full border text-[12px] font-bold ${
                        d.berlaku ? 'border-green-200 text-green-700 bg-green-50' : 'border-red-200 text-red-600 bg-red-50'
                      }`}
                    >
                      {d.berlaku ? 'Berlaku' : 'Tidak Berlaku'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-center whitespace-nowrap">
                    <button title="Lihat PDF" onClick={() => setLihat(d)} className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 active:scale-95">
                      <i className="fa-solid fa-eye"></i>
                    </button>
                    <button title="Riwayat perubahan" onClick={() => bukaRiwayat(d)} className="w-8 h-8 rounded-lg text-slate-500 hover:bg-slate-100 active:scale-95">
                      <i className="fa-solid fa-clock-rotate-left"></i>
                    </button>
                    {kelola && (
                      <>
                        <button title="Ubah / ganti PDF" onClick={() => buka(d)} className="w-8 h-8 rounded-lg text-blue-500 hover:bg-blue-50 active:scale-95">
                          <i className="fa-solid fa-pen"></i>
                        </button>
                        <button title="Hapus" onClick={() => hapus(d)} className="w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-700 active:scale-95">
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pratinjau PDF */}
      {lihat && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50" onClick={() => setLihat(null)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-5xl h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 gap-3">
              <div className="min-w-0">
                <div className="font-extrabold text-slate-900 truncate">{lihat.nomor}</div>
                <div className="text-[13px] text-slate-500 truncate">{lihat.judul}</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a href={perdirApi.urlBerkas(lihat.id, true)} className="px-4 py-2 rounded-xl border border-slate-200 text-[13px] font-bold text-slate-700 hover:bg-slate-50">
                  <i className="fa-solid fa-download mr-2"></i>Unduh
                </a>
                <a href={perdirApi.urlBerkas(lihat.id)} target="_blank" rel="noreferrer" className="px-4 py-2 rounded-xl border border-slate-200 text-[13px] font-bold text-slate-700 hover:bg-slate-50">
                  Tab baru
                </a>
                <button onClick={() => setLihat(null)} className="w-9 h-9 rounded-lg text-slate-500 hover:bg-slate-100">
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>
            </div>
            <iframe title={lihat.nomor} src={perdirApi.urlBerkas(lihat.id)} className="flex-1 w-full rounded-b-2xl" />
          </div>
        </div>
      )}

      {/* Riwayat perubahan */}
      {riwayat && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50" onClick={() => setRiwayat(null)}>
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-200">
              <div className="font-extrabold text-slate-900">Riwayat Perubahan</div>
              <div className="text-[13px] text-slate-500">{riwayat.judul}</div>
            </div>
            <div className="p-6 overflow-y-auto space-y-3">
              {riwayat.baris === null && <div className="text-slate-400 text-center py-6">Memuat...</div>}
              {riwayat.baris && riwayat.baris.length === 0 && <div className="text-slate-400 text-center py-6">Belum ada riwayat.</div>}
              {(riwayat.baris || []).map((r) => {
                const a = AKSI[r.aksi] || { label: r.aksi, warna: 'text-slate-700 bg-slate-50 border-slate-200' };
                return (
                  <div key={r.id} className="border border-slate-200 rounded-xl px-4 py-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <span className={`inline-flex px-3 py-0.5 rounded-full border text-[12px] font-bold ${a.warna}`}>{a.label}</span>
                      <span className="text-[12px] text-slate-400">{waktu(r.waktu)}</span>
                    </div>
                    <div className="mt-2 text-[14px] font-bold text-slate-800">{r.nama || r.nip || 'Tidak diketahui'}{r.nip && r.nama ? <span className="font-medium text-slate-400"> · {r.nip}</span> : null}</div>
                    {r.keterangan && <div className="text-[13px] text-slate-600 mt-1">{r.keterangan}</div>}
                  </div>
                );
              })}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 text-right">
              <button onClick={() => setRiwayat(null)} className="px-5 py-2 rounded-xl border border-slate-200 font-bold text-[14px] text-slate-700 hover:bg-slate-50">Tutup</button>
            </div>
          </div>
        </div>
      )}

      {/* Form unggah / ubah */}
      {form && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/50">
          <form onSubmit={simpan} className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6 space-y-4">
            <div className="text-[18px] font-extrabold text-slate-900">{form.id ? 'Ubah Dokumen Perdir' : 'Upload Perdir Baru'}</div>
            {pesanForm && <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-[13px] font-medium">{pesanForm}</div>}
            <label className="block">
              <span className="text-[13px] font-bold text-slate-700">Nomor Peraturan</span>
              <input required value={form.nomor} onChange={(e) => setForm({ ...form, nomor: e.target.value })} placeholder="mis. SK-DIR/023/2026"
                className="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:ring-2 focus:ring-blue-200" />
            </label>
            <label className="block">
              <span className="text-[13px] font-bold text-slate-700">Judul Dokumen</span>
              <input required value={form.judul} onChange={(e) => setForm({ ...form, judul: e.target.value })}
                className="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:ring-2 focus:ring-blue-200" />
            </label>
            <label className="block">
              <span className="text-[13px] font-bold text-slate-700">Tanggal Penetapan</span>
              <input type="date" value={form.tanggalPenetapan} onChange={(e) => setForm({ ...form, tanggalPenetapan: e.target.value })}
                className="mt-1 w-full px-4 py-2.5 rounded-xl border border-slate-200 text-[14px] focus:outline-none focus:ring-2 focus:ring-blue-200" />
            </label>
            <label className="block">
              <span className="text-[13px] font-bold text-slate-700">{form.id ? 'Ganti File PDF (opsional)' : 'File PDF (maks. 10 MB)'}</span>
              {form.id && <div className="text-[12px] text-slate-400">Saat ini: {form.namaFile}</div>}
              <input type="file" accept="application/pdf,.pdf" onChange={(e) => setForm({ ...form, berkas: e.target.files[0] || null })}
                className="mt-1 w-full text-[13px] file:mr-3 file:px-4 file:py-2 file:rounded-lg file:border-0 file:bg-blue-50 file:text-[#1687F5] file:font-bold" />
            </label>
            <label className="flex items-center gap-2 text-[14px] font-bold text-slate-700">
              <input type="checkbox" checked={form.berlaku} onChange={(e) => setForm({ ...form, berlaku: e.target.checked })} />
              Dokumen ini berlaku
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" disabled={saving} onClick={() => setForm(null)} className="px-5 py-2.5 rounded-xl border border-slate-200 font-bold text-[14px] text-slate-700 hover:bg-slate-50">Batal</button>
              <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-xl bg-[#1687F5] hover:bg-blue-600 text-white font-bold text-[14px] disabled:opacity-60">
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}