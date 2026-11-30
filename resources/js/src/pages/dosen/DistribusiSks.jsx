import React, { useState, useEffect, useMemo } from 'react';
import { honorApi } from '../../HonorApi';

const TIERS = [
  { key: 'wajib', title: 'Wajib Mengajar', top: 'border-t-[#3B5BDB]', head: 'bg-[#EDF0FD]', pill: 'bg-[#3B5BDB] text-white', cell: 'bg-[#F6F8FE]' },
  { key: 'p100', title: 'Kelebihan SKS 100%', top: 'border-t-[#12A58A]', head: 'bg-[#E4F6F2]', pill: 'bg-[#12A58A] text-white', cell: 'bg-[#F4FBF9]' },
  { key: 'p50', title: 'Kelebihan SKS 50%', top: 'border-t-[#F2A33A]', head: 'bg-[#FDF2E0]', pill: 'bg-[#F2A33A] text-[#4A2E05]', cell: 'bg-[#FFFAF2]' },
  { key: 'none', title: 'Kelebihan SKS', top: 'border-t-[#B4BAC6]', head: 'bg-[#EEF0F3]', pill: 'bg-[#6B7280] text-white', cell: 'bg-[#F8F9FA]' },
];

const fmt = (n) => String(Math.round(Number(n) * 100) / 100).replace('.', ',');
const TH = 'px-4 py-3.5 text-[12.5px] font-semibold leading-snug text-slate-600';

// Catatan di bawah judul kolom mengikuti kelompok dosen (DS/DT) yang login
function catatan(key, wajib, maks) {
  if (key === 'wajib') return wajib != null ? `${fmt(wajib)} SKS` : null;
  if (key === 'p100') return wajib != null && maks != null ? `WM + ${fmt(maks - wajib)} SKS` : null;
  if (key === 'p50') return '100% + 4 SKS';
  return 'tidak dibayarkan';
}

export default function DistribusiSksTabel() {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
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

  // data dosen yang sedang login (server mengambil dari akun login; tidak ada id dosen di permintaan)
  useEffect(() => {
    if (!smt) return;
    let batal = false;
    setLoading(true);
    setPesanError('');
    honorApi
      .distribusiSks(smt)
      .then((d) => !batal && setData(d))
      .catch((e) => {
        if (batal) return;
        setData(null);
        setPesanError(e.message);
      })
      .finally(() => !batal && setLoading(false));
    return () => {
      batal = true;
    };
  }, [smt]);

  // Urut per kelompok warna: biru (wajib) -> hijau (100%) -> oranye (50%) -> abu-abu (tidak dibayarkan).
  // Kunci urut: warna pertama yang terisi, lalu warna terakhir yang terisi. Baris campuran (mis. hijau + oranye)
  // jatuh tepat sebelum baris oranye murni, jadi tiap warna menyambung tanpa lompatan.
  // Di dalam kelompok yang sama urut jurusan, prodi, MK, kelas.
  const baris = useMemo(() => {
    const awal = (r) => {
      const i = TIERS.findIndex((t) => Number(r[t.key]) > 0);
      return i === -1 ? TIERS.length : i;
    };
    const akhir = (r) => {
      let j = -1;
      TIERS.forEach((t, i) => {
        if (Number(r[t.key]) > 0) j = i;
      });
      return j === -1 ? TIERS.length : j;
    };
    const cmp = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'id', { numeric: true, sensitivity: 'base' });
    return [...(data?.baris || [])].sort(
      (a, b) =>
        awal(a) - awal(b) || akhir(a) - akhir(b) || cmp(a.jurusan, b.jurusan) || cmp(a.prodi, b.prodi) || cmp(a.mk, b.mk) || cmp(a.kelas, b.kelas)
    );
  }, [data]);

  return (
    <div className="flex-1 w-full bg-[#f8fafc] p-8" style={{ fontFamily: "'Figtree', system-ui, sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Figtree:wght@400;500;600;700&display=swap');`}</style>

      <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-4 mb-6">
        <div>
          <h1 className="text-[26px] font-extrabold text-[#0F172A] mb-1">Distribusi SKS</h1>
          <p className="text-[14px] text-slate-500 font-medium">
            {data?.nama ? `${data.nama} · ` : ''}
            {data?.kelompok ? `Kelompok ${data.kelompok} · ` : ''}
            Data distribusi SKS dari Academia.
          </p>
        </div>
        <div className="flex items-center bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm">
          <i className="fa-regular fa-calendar text-slate-400 mr-2.5 text-[14px]"></i>
          <select
            value={smt}
            onChange={(e) => setSmt(e.target.value)}
            className="bg-transparent text-[14px] font-bold text-slate-700 focus:outline-none cursor-pointer"
          >
            {semester.map((x) => (
              <option key={x.kode} value={x.kode}>
                {x.label} ({x.kode})
              </option>
            ))}
          </select>
        </div>
      </div>

      {pesanError && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
      )}

      <div className="w-full overflow-hidden rounded-xl bg-white shadow-[0_1px_2px_rgba(15,23,42,0.06)] ring-1 ring-slate-200/80">
        <div className="overflow-x-auto">
          <table className="w-full min-w-max border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 align-bottom">
                <th className={`${TH} text-center`}>No</th>
                <th className={TH}>Jurusan</th>
                <th className={TH}>Program Studi</th>
                <th className={TH}>Jenis Kelas</th>
                <th className={`${TH} text-center`}>Nama<br />Kelas</th>
                <th className={TH}>Mata Kuliah</th>
                <th className={`${TH} text-center`}>SKS<br />MK</th>
                <th className={TH}>Metode<br />Pengajaran</th>
                <th className={`${TH} text-center`}>Jumlah<br />Dosen</th>
                <th className={`${TH} text-center`}>SKS<br />Dosen</th>
                {TIERS.map((t) => {
                  const c = catatan(t.key, data?.sksWajib, data?.sksMaks);
                  return (
                    <th key={t.key} className={`${TH} w-[130px] border-t-4 text-center ${t.top} ${t.head}`}>
                      {t.title}
                      {c && <div className="mt-0.5 text-[11.5px] font-medium text-slate-500">({c})</div>}
                    </th>
                  );
                })}
              </tr>
            </thead>

            <tbody className="text-[13.5px] text-slate-600">
              {baris.length === 0 ? (
                <tr>
                  <td colSpan={10 + TIERS.length} className="px-4 py-10 text-center text-slate-400 font-bold">
                    {loading ? 'Memuat data...' : 'Belum ada data distribusi SKS untuk periode ini.'}
                  </td>
                </tr>
              ) : (
                baris.map((r, i) => (
                  <tr key={i} className="border-b border-slate-100 transition-colors hover:bg-[#F7F8FC]">
                    <td className="px-4 py-4 text-center tabular-nums text-slate-400">{i + 1}</td>
                    <td className="px-4 py-4 leading-snug">{r.jurusan || '-'}</td>
                    <td className="px-4 py-4 leading-snug">{r.prodi || '-'}</td>
                    <td className="px-4 py-4">{r.jenis || '-'}</td>
                    <td className="px-4 py-4 text-center">
                      <span className="inline-flex h-8 min-w-[2.25rem] items-center justify-center rounded-lg bg-slate-900 px-2 text-[13px] font-bold text-white">
                        {r.kelas || '-'}
                      </span>
                    </td>
                    <td className="px-4 py-4 font-semibold leading-snug text-slate-900">{r.mk || '-'}</td>
                    <td className="px-4 py-4 text-center tabular-nums">{r.sks != null ? fmt(r.sks) : '-'}</td>
                    <td className="px-4 py-4">{r.metode || '-'}</td>
                    <td className="px-4 py-4 text-center tabular-nums">{r.dosen ?? '-'}</td>
                    <td className="px-4 py-4 text-center font-semibold tabular-nums text-slate-800">{fmt(r.sksDosen)}</td>
                    {TIERS.map((t) => (
                      <td key={t.key} className={`px-4 py-4 text-center ${t.cell}`}>
                        {r[t.key] ? (
                          <span className={`inline-block rounded-md px-2.5 py-1 text-[12px] font-bold tabular-nums ${t.pill}`}>{fmt(r[t.key])} SKS</span>
                        ) : (
                          <span className="text-slate-300">&ndash;</span>
                        )}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>

            {baris.length > 0 && (
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50 font-bold text-slate-800">
                  <td colSpan="9" className="px-4 py-4 text-right text-[13.5px]">Total</td>
                  <td className="px-4 py-4 text-center tabular-nums">{fmt(data.total.sksDosen)}</td>
                  {TIERS.map((t) => (
                    <td key={t.key} className="px-4 py-4 text-center tabular-nums">
                      {data.total[t.key] ? `${fmt(data.total[t.key])} SKS` : <span className="text-slate-300">&ndash;</span>}
                    </td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}