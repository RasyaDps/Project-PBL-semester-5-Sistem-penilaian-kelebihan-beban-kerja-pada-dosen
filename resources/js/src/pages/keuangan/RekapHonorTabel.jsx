import { Spinner, LapisMemuat } from '../../Memuat';
import React, { useState, useEffect, useMemo } from 'react';
import { honorApi } from '../../HonorApi';
import FilterJurusan, { cocokJurusan } from '../../FilterJurusan';
import { rp, susunPerJurusan, jumlahkan } from '../../rekapHonorUtil';
import { eksporRekapExcel, unduhXlsx } from './eksporRekapExcel';

const PER_HALAMAN = 10;
const TH = 'border-r border-b border-slate-800 px-5 py-4 text-[14px] font-extrabold text-black';
const TD = 'border-r border-b border-slate-800 px-5 py-3.5';

// Tampilan rekap honor (hanya data yang sudah diverifikasi Keuangan). bisaExport = tampilkan tombol Export Excel.
export default function RekapHonorTabel({ bisaExport = false }) {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [data, setData] = useState([]);
  const [pphGol, setPphGol] = useState({ IV: 15, III: 5, II: 0, I: 0 });
  const [loading, setLoading] = useState(false);
  const [pesanError, setPesanError] = useState('');

  const [tampilan, setTampilan] = useState('dosen'); // dosen | jurusan
  const [filterJurusan, setFilterJurusan] = useState('');
  const [cari, setCari] = useState('');
  const [halaman, setHalaman] = useState(1);
  const [mengekspor, setMengekspor] = useState(false);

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

  useEffect(() => {
    if (!smt) return;
    let batal = false;
    setLoading(true);
    setPesanError('');
    honorApi
      .rekapHonor(smt)
      .then((r) => {
        if (batal) return;
        setData(Array.isArray(r.data) ? r.data : []);
        if (r.pphGolongan) setPphGol(r.pphGolongan);
      })
      .catch((e) => !batal && setPesanError(e.message))
      .finally(() => !batal && setLoading(false));
    return () => {
      batal = true;
    };
  }, [smt]);

  useEffect(() => setHalaman(1), [smt, filterJurusan, cari, tampilan]);

  const labelSmt = semester.find((s) => s.kode === smt)?.label || smt;

  const tersaring = useMemo(() => {
    const q = cari.trim().toLowerCase();
    return data.filter(
      (r) =>
        cocokJurusan(r.jurusan, filterJurusan) &&
        (!q || String(r.nama).toLowerCase().includes(q) || String(r.nip || '').includes(q))
    );
  }, [data, filterJurusan, cari]);

  const total = useMemo(() => jumlahkan(tersaring), [tersaring]);
  const perJurusan = useMemo(() => susunPerJurusan(tersaring), [tersaring]);

  const totalHalaman = Math.max(1, Math.ceil(tersaring.length / PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const mulai = (halamanAktif - 1) * PER_HALAMAN;
  const tampil = tersaring.slice(mulai, mulai + PER_HALAMAN);

  const ekspor = async () => {
    setMengekspor(true);
    setPesanError('');
    try {
      const buf = await eksporRekapExcel({
        semesterLabel: labelSmt,
        pphGolongan: pphGol,
        perDosen: tersaring,
        namaFilter: filterJurusan ? 'jurusan terpilih' : '',
      });
      unduhXlsx(buf, `Rekap_Honorarium_${smt}.xlsx`);
    } catch (e) {
      setPesanError(`Gagal membuat file Excel: ${e.message}`);
    } finally {
      setMengekspor(false);
    }
  };

  const sel = 'bg-white border border-slate-300 rounded-xl px-4 py-2.5 text-[14px] font-bold text-slate-800 focus:outline-none focus:border-[#1687F5] shadow-sm cursor-pointer';
  const kosong = loading ? <div className="flex justify-center py-4"><Spinner /></div> : `Belum ada honor yang diverifikasi Keuangan untuk ${labelSmt || 'periode ini'}.`;

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
      <div className="w-full">
        <div className="flex flex-col md:flex-row justify-between md:items-end gap-4 mb-6">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Rekapitulasi Honorarium</h1>
            <p className="text-[16px] text-slate-600 font-medium">
              Honor pengajaran dan non-pengajaran per dosen yang sudah diverifikasi Keuangan
            </p>
          </div>
          {bisaExport && (
            <button
              onClick={ekspor}
              disabled={mengekspor || tersaring.length === 0}
              className="flex items-center gap-2 bg-[#10b981] hover:bg-[#059669] disabled:opacity-50 text-white px-5 py-2.5 rounded-lg font-bold text-[14px] transition-colors shadow-sm"
            >
              <i className={`fa-solid ${mengekspor ? 'fa-spinner fa-spin' : 'fa-file-excel'} text-[16px]`}></i>
              {mengekspor ? 'Membuat file...' : 'Export Laporan (excel)'}
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 mb-5">
          <select value={smt} onChange={(e) => setSmt(e.target.value)} className={sel}>
            {semester.map((s) => (
              <option key={s.kode} value={s.kode}>
                {s.label}
              </option>
            ))}
          </select>
          <FilterJurusan value={filterJurusan} onChange={setFilterJurusan} />
          <input
            type="text"
            value={cari}
            onChange={(e) => setCari(e.target.value)}
            placeholder="Cari nama dosen / NIP..."
            className="w-[260px] px-4 py-2.5 bg-white border border-slate-300 rounded-full text-[14px] font-medium focus:outline-none focus:border-[#1687F5] shadow-sm"
          />
          <div className="ml-auto flex rounded-xl border border-slate-300 overflow-hidden bg-white text-[13.5px] font-bold">
            {[['dosen', 'Per Dosen'], ['jurusan', 'Per Jurusan']].map(([k, l]) => (
              <button
                key={k}
                onClick={() => setTampilan(k)}
                className={`px-4 py-2.5 ${tampilan === k ? 'bg-[#1687F5] text-white' : 'text-slate-600 hover:bg-slate-50'}`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>

        {pesanError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
        )}
        <p className="mb-3 text-[13px] text-slate-500 font-medium">
          Hanya honor berstatus <b>Terverifikasi</b>. Bagian yang belum diverifikasi (pengajaran atau non-pengajaran) ditampilkan "-" dan dihitung 0. PPh 21 menurut golongan (Gol IV {pphGol.IV}%, Gol III {pphGol.III}%, Gol II/I {pphGol.II}%).
        </p>

        {tampilan === 'dosen' ? (
          <>
            <div className="relative">
            <LapisMemuat tampil={loading && tampil.length > 0} />
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left border-separate border-spacing-0 border-t-2 border-l-2 border-slate-800 rounded-xl overflow-hidden shadow-sm min-w-[1000px]">
                <thead className="bg-[#E8F1FD]">
                  <tr>
                    <th className={`${TH} text-center w-[64px] border-t-0`}>No</th>
                    <th className={TH}>Nama Dosen</th>
                    <th className={TH}>Jurusan / Prodi</th>
                    <th className={`${TH} text-right`}>Honor Pengajaran</th>
                    <th className={`${TH} text-right`}>Honor Non-Pengajaran</th>
                    <th className={`${TH} text-right`}>Total Bruto</th>
                    <th className={`${TH} text-right`}>PPh 21</th>
                    <th className={`${TH} text-right`}>Netto</th>
                  </tr>
                </thead>
                <tbody className="text-[14.5px] text-black font-semibold bg-white">
                  {tampil.length === 0 ? (
                    <tr>
                      <td colSpan="8" className={`${TD} text-center text-slate-400 font-bold py-10`}>
                        {kosong}
                      </td>
                    </tr>
                  ) : (
                    tampil.map((r, i) => (
                      <tr key={r.idSdm} className="hover:bg-slate-50 transition-colors">
                        <td className={`${TD} text-center`}>{mulai + i + 1}</td>
                        <td className={TD}>
                          <div>{r.nama}</div>
                          <div className="text-[12px] text-slate-500 font-medium">{r.nip || '-'}</div>
                        </td>
                        <td className={`${TD} text-[13px]`}>{r.jurusan || '-'}</td>
                        <td className={`${TD} text-right`}>{r.pengajaranTerverifikasi ? rp(r.pengajaran) : <span className="text-slate-400">-</span>}</td>
                        <td className={`${TD} text-right`}>{r.nonPengajaranTerverifikasi ? rp(r.nonPengajaran) : <span className="text-slate-400">-</span>}</td>
                        <td className={`${TD} text-right font-extrabold`}>{rp(r.bruto)}</td>
                        <td className={`${TD} text-right`}>
                          {rp(r.pajak)}
                          <div className="text-[11px] text-slate-500 font-medium">{String(r.pphPersen ?? 0).replace('.', ',')}%</div>
                        </td>
                        <td className={`${TD} text-right font-extrabold text-emerald-700`}>{rp(r.netto)}</td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-slate-50 font-extrabold text-[15px]">
                    <td colSpan="3" className={`${TD} text-center text-[16px]`}>
                      Grand Total ({tersaring.length} dosen) :
                    </td>
                    <td className={`${TD} text-right`}>{rp(total.pengajaran)}</td>
                    <td className={`${TD} text-right`}>{rp(total.nonPengajaran)}</td>
                    <td className={`${TD} text-right`}>{rp(total.bruto)}</td>
                    <td className={`${TD} text-right`}>{rp(total.pajak)}</td>
                    <td className={`${TD} text-right text-emerald-700`}>{rp(total.netto)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            </div>

            {tersaring.length > 0 && (
              <div className="flex flex-col md:flex-row items-center justify-between gap-3 mt-4 text-[13px] text-slate-600 font-medium">
                <span>
                  Menampilkan {mulai + 1}–{Math.min(mulai + PER_HALAMAN, tersaring.length)} dari {tersaring.length} dosen
                </span>
                <div className="flex items-center gap-1">
                  <button type="button" disabled={halamanAktif === 1} onClick={() => setHalaman(halamanAktif - 1)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40 hover:bg-slate-50">Sebelumnya</button>
                  <span className="px-3 font-bold">{halamanAktif} / {totalHalaman}</span>
                  <button type="button" disabled={halamanAktif === totalHalaman} onClick={() => setHalaman(halamanAktif + 1)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white disabled:opacity-40 hover:bg-slate-50">Berikutnya</button>
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="relative">
          <LapisMemuat tampil={loading && perJurusan.length > 0} />
          <div className="w-full overflow-x-auto">
            <table className="w-full text-left border-separate border-spacing-0 border-t-2 border-l-2 border-slate-800 rounded-xl overflow-hidden shadow-sm min-w-[900px]">
              <thead className="bg-[#E8F1FD]">
                <tr>
                  <th className={`${TH} text-center w-[64px]`}>No</th>
                  <th className={TH}>Jurusan</th>
                  <th className={`${TH} text-center`}>Jumlah Dosen</th>
                  <th className={`${TH} text-right`}>Honor Pengajaran</th>
                  <th className={`${TH} text-right`}>Honor Non-Pengajaran</th>
                  <th className={`${TH} text-right`}>Total Bruto</th>
                  <th className={`${TH} text-right`}>PPh 21</th>
                  <th className={`${TH} text-right`}>Netto</th>
                </tr>
              </thead>
              <tbody className="text-[14.5px] text-black font-semibold bg-white">
                {perJurusan.length === 0 ? (
                  <tr>
                    <td colSpan="8" className={`${TD} text-center text-slate-400 font-bold py-10`}>
                      {kosong}
                    </td>
                  </tr>
                ) : (
                  perJurusan.map((k, i) => (
                    <tr key={k.nama} className="hover:bg-slate-50 transition-colors">
                      <td className={`${TD} text-center`}>{i + 1}</td>
                      <td className={TD}>{k.nama}</td>
                      <td className={`${TD} text-center`}>{k.dosen}</td>
                      <td className={`${TD} text-right`}>{rp(k.pengajaran)}</td>
                      <td className={`${TD} text-right`}>{rp(k.nonPengajaran)}</td>
                      <td className={`${TD} text-right font-extrabold`}>{rp(k.bruto)}</td>
                      <td className={`${TD} text-right`}>{rp(k.pajak)}</td>
                      <td className={`${TD} text-right font-extrabold text-emerald-700`}>{rp(k.netto)}</td>
                    </tr>
                  ))
                )}
                <tr className="bg-slate-50 font-extrabold text-[15px]">
                  <td colSpan="2" className={`${TD} text-center text-[16px]`}>Grand Total :</td>
                  <td className={`${TD} text-center`}>{total.dosen}</td>
                  <td className={`${TD} text-right`}>{rp(total.pengajaran)}</td>
                  <td className={`${TD} text-right`}>{rp(total.nonPengajaran)}</td>
                  <td className={`${TD} text-right`}>{rp(total.bruto)}</td>
                  <td className={`${TD} text-right`}>{rp(total.pajak)}</td>
                  <td className={`${TD} text-right text-emerald-700`}>{rp(total.netto)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          </div>
        )}
      </div>
    </div>
  );
}