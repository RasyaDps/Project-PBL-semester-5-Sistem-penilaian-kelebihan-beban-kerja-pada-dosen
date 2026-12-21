import { Spinner } from '../../Memuat';
import React, { useState, useEffect, useMemo } from 'react';
import { honorApi } from '../../HonorApi';

const TAB_PENDIDIKAN = 'Pendidikan';
const TAB_PENUNJANG = 'Penunjang';

const rp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const angka = (n) => String(Math.round(Number(n) * 100) / 100).replace('.', ',');

// Keterangan baris yang tidak dibayar / belum bisa dihitung (dari server: statusHonor)
const KETERANGAN = {
  bkd: 'Masuk BKD',
  bukan_tetap: 'Sesuai kontrak',
};

export default function HonorNonPengajaranDosen() {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [activeTab, setActiveTab] = useState(TAB_PENDIDIKAN);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pesanError, setPesanError] = useState('');
  const [pesanKosong, setPesanKosong] = useState('');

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
    if (!smt) return undefined;
    let batal = false;
    setLoading(true);
    setPesanError('');
    setPesanKosong('');
    honorApi
      .nonPengajaranSaya(smt)
      .then((d) => !batal && setData(d))
      .catch((e) => {
        if (batal) return;
        setData(null);
        // 404 = belum ada data / akun belum terhubung: informasi biasa, bukan kegagalan
        if (e.status === 404) setPesanKosong(e.message);
        else setPesanError(e.message);
      })
      .finally(() => !batal && setLoading(false));
    return () => {
      batal = true;
    };
  }, [smt]);

  const grupTab = useMemo(() => (data?.grup || []).filter((g) => g.tab === activeTab), [data, activeTab]);
  const jumlahTab = useMemo(
    () => ({
      [TAB_PENDIDIKAN]: (data?.grup || []).filter((g) => g.tab === TAB_PENDIDIKAN).length,
      [TAB_PENUNJANG]: (data?.grup || []).filter((g) => g.tab === TAB_PENUNJANG).length,
    }),
    [data]
  );

  // Kalkulasi per tab. Subtotal grup hanya menjumlah baris berstatus "dibayar" (dihitung server).
  const pphPersen = data?.pphPersen ?? 0;
  const tabBruto = grupTab.reduce((a, g) => a + g.totalSubtotal, 0);
  const tabPph = Math.round((tabBruto * pphPersen) / 100);
  const tabNetto = tabBruto - tabPph;
  const stringPenjumlahan = grupTab.map((g) => rp(g.totalSubtotal)).join(' + ');
  const adaCek = grupTab.some((g) => g.baris.some((b) => b.statusHonor === 'cek'));

  // status verifikasi Keuangan dipisah per tab (Pendidikan / Penunjang)
  const vTab = data?.verifikasiKategori?.[activeTab === TAB_PENUNJANG ? 'penunjang' : 'pendidikan'] || data?.verifikasi;
  const terverifikasi = vTab?.status === 'terverifikasi';
  const ditolak = vTab?.status === 'ditolak';

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8 relative">
      <div className="w-full">
        {/* Header Section */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center mb-8 gap-6">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Rincian Honor Non-Pengajaran</h1>
            {data && (
              <div className="flex flex-wrap items-center gap-3 text-slate-600 font-medium text-[15px]">
                <span>{data.nama}</span>
                {data.nip && (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                    <span>NIP. {data.nip}</span>
                  </>
                )}
                {data.golongan && (
                  <>
                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                    <span className="font-bold text-[#1687F5]">{data.golongan}</span>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-bold text-slate-700">Periode</label>
              <div className="relative">
                <select
                  value={smt}
                  onChange={(e) => setSmt(e.target.value)}
                  className="bg-white border border-slate-300 rounded-xl pl-4 pr-10 py-2.5 text-[14px] font-bold text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all appearance-none cursor-pointer shadow-sm min-w-[180px]"
                >
                  {semester.map((x) => (
                    <option key={x.kode} value={x.kode}>
                      {x.label}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-slate-500">
                  <i className="fa-solid fa-chevron-down text-[12px]"></i>
                </div>
              </div>
            </div>

            {data && (
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-bold text-slate-700">Status Pembayaran</label>
                {terverifikasi ? (
                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700 font-bold text-[14px] shadow-sm">
                    <i className="fa-solid fa-circle-check"></i> Terverifikasi Keuangan
                  </div>
                ) : ditolak ? (
                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-red-200 bg-red-50 text-red-600 font-bold text-[14px] shadow-sm">
                    <i className="fa-solid fa-circle-xmark"></i> Ditolak Keuangan
                  </div>
                ) : (
                  <div className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-600 font-bold text-[14px] shadow-sm">
                    <i className="fa-solid fa-clock"></i> Menunggu Verifikasi
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {pesanError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
        )}
        {ditolak && vTab?.catatan && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">
            Catatan Keuangan ({activeTab}): {vTab.catatan}
          </div>
        )}

        {/* Tab Navigasi Menu */}
        <div className="flex items-center gap-6 border-b border-slate-300 mb-6">
          <button
            onClick={() => setActiveTab(TAB_PENDIDIKAN)}
            className={`pb-3 text-[16px] font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === TAB_PENDIDIKAN ? 'text-[#1687F5] border-[#1687F5]' : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}
          >
            <i className="fa-solid fa-graduation-cap"></i> Pendidikan
            {data && <span className="text-[12px] font-semibold text-slate-400">({jumlahTab[TAB_PENDIDIKAN]})</span>}
          </button>
          <button
            onClick={() => setActiveTab(TAB_PENUNJANG)}
            className={`pb-3 text-[16px] font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === TAB_PENUNJANG ? 'text-[#1687F5] border-[#1687F5]' : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}
          >
            <i className="fa-solid fa-chalkboard-user"></i> Penunjang
            {data && <span className="text-[12px] font-semibold text-slate-400">({jumlahTab[TAB_PENUNJANG]})</span>}
          </button>
        </div>

        {/* Detail Tabel Data */}
        <div className="bg-white border border-slate-200 p-8 rounded-2xl shadow-sm">
          {loading ? (
            <div className="flex justify-center py-16"><Spinner ukuran={40} /></div>
          ) : grupTab.length === 0 ? (
            <div className="text-center py-10 text-slate-500 font-medium">
              {pesanKosong || 'Belum ada rincian kegiatan untuk kategori ini pada periode terpilih.'}
            </div>
          ) : (
            grupTab.map((group) => (
              <div key={group.jenis} className="mb-8 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px] border-collapse min-w-[1100px]">
                    <thead className="bg-[#f8fafc] border-b border-slate-200 text-slate-700">
                      <tr>
                        <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px]">NAMA KEGIATAN</th>
                        {group.baris.some((r) => r.kategoriDosen) && <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px]">KATEGORI</th>}
                        <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px]">JUDUL</th>
                        <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px]">NAMA MAHASISWA</th>
                        <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px] text-center">SKS</th>
                        <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px]">STATUS</th>
                        <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px]">KETERANGAN</th>
                        <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px] text-right">TARIF SBM</th>
                        <th className="px-5 py-4 font-extrabold uppercase tracking-wider text-[12px] text-right">SUBTOTAL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-600 bg-white">
                      {group.baris.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50/50 align-top">
                          <td className="px-5 py-3 font-bold text-slate-800 whitespace-nowrap">{group.jenis}</td>
                          {group.baris.some((r) => r.kategoriDosen) && <td className="px-5 py-3 min-w-[150px]">{row.kategoriDosen || '-'}</td>}
                          <td className="px-5 py-3 min-w-[260px]">{row.judul || '-'}</td>
                          <td className="px-5 py-3">{row.mahasiswa || '-'}</td>
                          <td className="px-5 py-3 text-center">{row.sks != null ? angka(row.sks) : '-'}</td>
                          <td className="px-5 py-3">{row.status || '-'}</td>
                          <td className="px-5 py-3 text-[12px] text-slate-500 min-w-[200px] max-w-[280px]">{row.keterangan || '-'}</td>
                          <td className="px-5 py-3 text-right">
                            {row.tarif}
                          </td>
                          <td className="px-5 py-3 text-right font-bold text-slate-900">
                            {row.statusHonor === 'dibayar' ? (
                              rp(row.subtotal)
                            ) : (
                              <span className="text-slate-400 font-normal">{KETERANGAN[row.statusHonor] || '-'}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-[#f8fafc] border-t border-slate-200 text-slate-800 font-bold">
                      <tr>
                        <td colSpan={group.baris.some((r) => r.kategoriDosen) ? 3 : 2} className="px-5 py-4 text-[14px]">Total</td>
                        <td className="px-5 py-4 text-left">{group.totalMahasiswa}</td>
                        <td colSpan="4"></td>
                        <td className="px-5 py-4 text-right text-[14px]">{rp(group.totalSubtotal)}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            ))
          )}

          {adaCek && (
            <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-[13px] font-medium px-4 py-3">
              Ada kegiatan yang honornya belum bisa dihitung (data pendukung belum lengkap). Kegiatan itu belum masuk total di bawah.
            </div>
          )}

          {/* Kotak Summary (Ringkasan Honor Bruto & Netto) */}
          {grupTab.length > 0 && (
            <div className="bg-slate-200 border border-slate-300 rounded-xl p-6 flex flex-col md:flex-row justify-between items-center mt-10">
              <div className="w-full md:w-auto">
                <div className="text-[14px] text-slate-600 font-bold mb-3">Ringkasan Honor Tab Ini</div>
                <div className="text-[14px] text-slate-700 mt-1 flex flex-wrap items-center gap-2 font-medium">
                  <span>
                    Bruto :{' '}
                    <span className="font-bold text-slate-900">
                      {stringPenjumlahan || 0} = {rp(tabBruto)}
                    </span>
                  </span>
                  <span className="text-slate-400 mx-2">|</span>
                  <span>
                    Potongan PPH 21 ({String(pphPersen).replace('.', ',')}%) : <span className="font-bold text-red-500">-{rp(tabPph)}</span>
                  </span>
                </div>
              </div>

              <div className="w-full md:w-auto text-left md:text-right border-t md:border-t-0 md:border-l border-slate-400 pt-4 md:pt-0 md:pl-8 mt-4 md:mt-0">
                <div className="text-[12px] text-slate-500 font-bold uppercase tracking-wider mb-1">Total Netto {activeTab}</div>
                <div className="text-[22px] font-black text-[#1687F5]">{rp(tabNetto)}</div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}