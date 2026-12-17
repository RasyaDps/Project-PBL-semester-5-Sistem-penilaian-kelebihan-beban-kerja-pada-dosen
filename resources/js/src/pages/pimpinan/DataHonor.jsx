import { pesanDataKosong } from '../../pesanKosong';
import { Spinner, LapisMemuat } from '../../Memuat';
import { useState, useEffect } from 'react';
import { honorApi } from '../../HonorApi';
import RekapHonorMingguan from './RekapHonorMingguan';
import FilterJurusan, { cocokJurusan } from '../../FilterJurusan';

const rupiah = (n) => (n === null || n === undefined ? '-' : 'Rp ' + Math.round(Number(n)).toLocaleString('id-ID'));
const angka = (n) => (n === null || n === undefined ? '-' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 }));

// Badge status verifikasi (validasi oleh Keuangan menyusul; sementara hanya tampilan)
function BadgeVerifikasi({ label, besar }) {
  const ukuran = besar ? 'px-4 py-1.5 text-[14px]' : 'px-3 py-1 text-[12px]';
  if (label === 'Terverifikasi') {
    return <span className={`inline-flex ${ukuran} rounded-full border border-green-300 bg-green-50 text-green-700 font-bold`}>Terverifikasi</span>;
  }
  if (label === 'Ditolak') {
    return <span className={`inline-flex ${ukuran} rounded-full border border-red-300 bg-red-50 text-red-600 font-bold`}>Ditolak</span>;
  }
  return <span className={`inline-flex ${ukuran} rounded-full border border-orange-300 bg-orange-50 text-orange-600 font-bold`}>Menunggu Verifikasi</span>;
}

/**
 * Satu kelas dari BKD -> 1 sampai 3 baris tampilan:
 *  - Beban lebih: 100% (di atas SKS wajib s.d. maks), 50% (4 SKS berikutnya), 0% (menutup kekurangan wajib / di luar batas)
 *  - Selesai: "Wajib" (memenuhi SKS wajib, tidak dibayar)
 *  - Perlu cek manual / honor ditunda: 1 baris tanpa nominal
 * Subtotal bagian = SKS bagian x tarif x (50% bila bagian 50%) x tatap muka dosen (minggu).
 */
function pecahKelas(k, kalikan) {
  const dasar = { ...k, indukSplit: false, anakSplit: false };
  if (k.status === 'Selesai') {
    return [{ ...dasar, kategori: 'WAJIB', sksBagian: k.sks, tarifEfektif: null, subtotal: 0 }];
  }
  if (k.status !== 'Beban lebih') {
    return [{ ...dasar, kategori: 'CEK', sksBagian: k.sks, tarifEfektif: null, subtotal: null }];
  }
  const hitung = k.sks100 !== null || k.sks50 !== null;
  if (!hitung) {
    return [{ ...dasar, kategori: 'TUNDA', sksBagian: k.sks, tarifEfektif: k.tarif, subtotal: null }];
  }
  const pengali = kalikan ? k.tatapMuka : 1;
  const bagian = [];
  const tambah = (kategori, sks, faktor) => {
    if (!(sks > 0)) return;
    const tarifEfektif = k.tarif === null ? null : k.tarif * faktor;
    bagian.push({
      ...dasar,
      kategori,
      sksBagian: sks,
      tarifEfektif,
      subtotal: tarifEfektif === null || pengali == null ? null : Math.round(sks * tarifEfektif * pengali),
    });
  };
  tambah('100%', k.sks100, 1);
  tambah('50%', k.sks50, 0.5);
  tambah('0%', k.sksTidakDibayar, 0);
  if (bagian.length === 0) {
    bagian.push({ ...dasar, kategori: '0%', sksBagian: k.sks, tarifEfektif: 0, subtotal: 0 });
  }
  const split = bagian.length > 1;
  return bagian.map((b, i) => ({
    ...b,
    indukSplit: split && i === 0,
    anakSplit: split && i > 0,
    infoSplit: split ? `${b.sksBagian}/${k.sks} SKS` : null,
  }));
}

const GAYA_KATEGORI = {
  '100%': 'border-green-200 text-green-700 bg-green-50',
  '50%': 'border-orange-200 text-orange-700 bg-orange-50',
  '0%': 'border-slate-200 text-slate-400 bg-slate-100',
  WAJIB: 'border-slate-200 text-slate-500 bg-slate-50',
  TUNDA: 'border-amber-200 text-amber-700 bg-amber-50',
  CEK: 'border-amber-200 text-amber-700 bg-amber-50',
};
const LABEL_KATEGORI = {
  '100%': 'Kelebihan SKS (100%)',
  '50%': 'Kelebihan SKS (50%)',
  '0%': 'Tidak dibayar (0%)',
  WAJIB: 'Memenuhi SKS Wajib',
  TUNDA: 'Honor ditunda',
  CEK: 'Perlu cek manual',
};

const PER_HALAMAN = 10;

// Badge simpulan asesor BKD SISTER (M = memenuhi); data dari detail.banding
const BadgeSimpulanBkd = ({ banding }) => {
  if (!banding || banding.status === 'nonaktif') return null;
  const peta = {
    memenuhi: ['bg-emerald-50 text-emerald-700 border-emerald-200', 'BKD SISTER: M'],
    tidak_memenuhi: ['bg-amber-50 text-amber-700 border-amber-200', `BKD SISTER: ${banding.simpulan || 'kosong'} (bukan M)`],
    tidak_ada_laporan: ['bg-amber-50 text-amber-700 border-amber-200', 'BKD SISTER: laporan tidak ada'],
    belum_ditarik: ['bg-slate-100 text-slate-500 border-slate-200', 'BKD SISTER: belum ditarik'],
  };
  const [gaya, teks] = peta[banding.status] || peta.belum_ditarik;
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border ${gaya}`}>{teks}</span>
  );
};

export default function DataHonor() {
  const [semester, setSemester] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [dosenList, setDosenList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pesanError, setPesanError] = useState('');
  const [filterHomebase, setFilterHomebase] = useState('');
  const [halaman, setHalaman] = useState(1);

  const [viewDetail, setViewDetail] = useState(false);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorDetail, setErrorDetail] = useState('');

  useEffect(() => {
    honorApi
      .semester()
      .then((s) => {
        setSemester(s);
        const t = s.find((x) => x.terkini) || s[0];
        if (t) setSelectedSemester(t.kode);
      })
      .catch((e) => setPesanError(e.message));
  }, []);

  useEffect(() => {
    if (!selectedSemester) return undefined;
    let batal = false;
    setLoading(true);
    setPesanError('');
    const tunda = setTimeout(() => {
      honorApi
        .mingguanDaftar(selectedSemester, searchQuery)
        .then((res) => !batal && setDosenList(res.data))
        .catch((e) => !batal && setPesanError(e.message))
        .finally(() => !batal && setLoading(false));
    }, 300);
    return () => {
      batal = true;
      clearTimeout(tunda);
    };
  }, [selectedSemester, searchQuery]);

  const bukaDetail = async (item) => {
    setViewDetail(true);
    setDetail(null);
    setErrorDetail('');
    setLoadingDetail(true);
    try {
      setDetail(await honorApi.mingguanDetail(item.idSdm, selectedSemester));
    } catch (e) {
      setErrorDetail(e.message);
    } finally {
      setLoadingDetail(false);
    }
  };

  const daftarTampil = dosenList.filter(
    (d) => cocokJurusan(d.homebase, filterHomebase)
  );
  const totalHalaman = Math.max(1, Math.ceil(daftarTampil.length / PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const mulaiIdx = (halamanAktif - 1) * PER_HALAMAN;
  const daftarHalaman = daftarTampil.slice(mulaiIdx, mulaiIdx + PER_HALAMAN);
  const nomorHalaman = (() => {
    const a = Math.max(1, Math.min(halamanAktif - 2, totalHalaman - 4));
    const b = Math.min(totalHalaman, a + 4);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  })();

  const labelSemester = semester.find((s) => s.kode === selectedSemester)?.label || selectedSemester;

  // === TAMPILAN HALAMAN DETAIL ===
  if (viewDetail) {
    const tetap = detail?.jenis === 'tetap';

    return (
      <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
        <div className="w-full">
          <button
            onClick={() => setViewDetail(false)}
            className="flex items-center gap-3 px-5 py-2.5 border border-slate-300 rounded-lg bg-white text-slate-700 font-bold hover:bg-slate-50 transition-colors mb-8 shadow-sm text-[15px] cursor-pointer"
          >
            <i className="fa-solid fa-arrow-left text-[#1687F5]"></i>
            Kembali ke Data Honor
          </button>

          {loadingDetail && <div className="flex justify-center py-16"><Spinner ukuran={40} label="Memuat rincian" /></div>}
          {errorDetail && (
            <div className="rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{errorDetail}</div>
          )}

          {detail && (
            <>
              <div className="flex justify-between items-start mb-8">
                <div>
                  <h1 className="text-[26px] font-extrabold text-black mb-1">Rincian Perhitungan SKS</h1>
                  <p className="text-[16px] text-slate-600 font-medium">
                    Pemeriksaan detail komponen SKS untuk <span className="font-bold text-black">{detail.nama}</span> pada periode {detail.semester.label}
                  </p>
                  <div className="mt-2"><BadgeSimpulanBkd banding={detail.banding} /></div>
                </div>
                {detail.verifikasi.label === 'Terverifikasi' ? (
                  <div className="flex items-center gap-2 text-green-700 bg-green-50 px-4 py-2 rounded-lg border border-green-300">
                    <i className="fa-solid fa-check-circle text-[16px]"></i>
                    <span className="font-bold text-[15px]">Terverifikasi Keuangan</span>
                  </div>
                ) : detail.verifikasi.label === 'Ditolak' ? (
                  <div className="flex items-center gap-2 text-red-600 bg-red-50 px-4 py-2 rounded-lg border border-red-200">
                    <i className="fa-solid fa-circle-xmark text-[16px]"></i>
                    <span className="font-semibold text-[15px]">Ditolak Keuangan</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-amber-600 bg-orange-50 px-4 py-2 rounded-lg border border-orange-200">
                    <i className="fa-solid fa-clock-rotate-left text-[16px]"></i>
                    <span className="font-semibold text-[15px]">Menunggu Verifikasi Keuangan</span>
                  </div>
                )}
              </div>

              {/* KOTAK INFO DOSEN */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4 mb-8 shadow-sm">
                <div className="flex flex-col">
                  <span className="text-[13px] text-slate-500 font-bold mb-1 uppercase tracking-wider">Nama Dosen</span>
                  <span className="text-[16px] font-bold text-black">{detail.nama}</span>
                </div>
                <div className="hidden lg:block w-[1px] h-10 bg-slate-200"></div>
                <div className="flex flex-col">
                  <span className="text-[13px] text-slate-500 font-bold mb-1 uppercase tracking-wider">Status Dosen</span>
                  <span className="text-[16px] font-bold text-[#1687F5]">{detail.kelompok || '-'}</span>
                </div>
                <div className="hidden lg:block w-[1px] h-10 bg-slate-200"></div>
                <div className="flex flex-col">
                  <span className="text-[13px] text-slate-500 font-bold mb-1 uppercase tracking-wider">NIP</span>
                  <span className="text-[16px] font-bold text-black">{detail.nip || '-'}</span>
                </div>
                <div className="hidden lg:block w-[1px] h-10 bg-slate-200"></div>
                <div className="flex flex-col">
                  <span className="text-[13px] text-slate-500 font-bold mb-1 uppercase tracking-wider">Jabatan / Golongan</span>
                  <span className="text-[16px] font-bold text-[#1687F5]">
                    {[detail.jabatanFungsional, detail.golongan].filter(Boolean).join(' ') || '-'}
                  </span>
                </div>
                <div className="hidden lg:block w-[1px] h-10 bg-slate-200"></div>
                <div className="flex flex-col">
                  <span className="text-[13px] text-slate-500 font-bold mb-1 uppercase tracking-wider">SKS Wajib / Maks</span>
                  <span className="text-[16px] font-bold text-[#1687F5]">
                    {detail.sksWajib != null ? `${detail.sksWajib} SKS / ${detail.sksMaks} SKS` : 'Belum diketahui'}
                  </span>
                </div>
              </div>

              {!tetap && (
                <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-[14px] font-medium px-4 py-3">
                  {detail.jenis === 'partime'
                    ? 'Dosen part-time: honor mengikuti kontrak, tidak dihitung dari kelebihan SKS.'
                    : 'Dosen belum terdaftar sebagai dosen tetap: honor tidak dihitung.'}
                </div>
              )}

              <RekapHonorMingguan dataAwal={detail} />

              <p className="mt-8 text-[13px] text-slate-500 flex items-center gap-2 font-medium">
                <i className="fa-solid fa-circle-info"></i>
                Mode Pengawasan (Read-Only). Data dari Academia: status kelas (wajib / 100% / 50%) mengikuti distribusi SKS, honor per minggu = tarif × (SKS 100% + 0,5 × SKS 50%) untuk kelas yang punya sesi di minggu itu.
              </p>
            </>
          )}
        </div>
      </div>
    );
  }

  // === TAMPILAN HALAMAN DAFTAR UTAMA ===
  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
      <div className="w-full">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Data Honorarium Dosen</h1>
            <p className="text-[16px] text-slate-600 font-medium">Rincian perhitungan kelebihan SKS dan honor per individu.</p>
          </div>

          <div className="flex items-center bg-white border border-slate-300 rounded-lg px-4 py-2.5 shadow-sm">
            <i className="fa-solid fa-filter text-slate-400 mr-3 text-[15px]"></i>
            <select
              value={selectedSemester}
              onChange={(e) => { setSelectedSemester(e.target.value); setHalaman(1); }}
              className="bg-transparent border-none text-[15px] font-bold text-slate-700 focus:outline-none cursor-pointer"
            >
              {semester.map((s) => (
                <option key={s.kode} value={s.kode}>
                  {s.label} ({s.kode})
                </option>
              ))}
            </select>
          </div>
        </div>

        {pesanError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-4 bg-white">
            <div className="relative w-full max-w-[320px]">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-slate-400">
                <i className="fa-solid fa-magnifying-glass text-[14px]"></i>
              </div>
              <input
                type="text"
                placeholder="Cari nama dosen / NIP..."
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setHalaman(1); }}
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-full text-[14px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1687F5] focus:ring-2 focus:ring-blue-50 transition-all shadow-sm"
              />
            </div>
            <div className="flex items-center gap-4">
              <FilterJurusan value={filterHomebase} onChange={(v) => { setFilterHomebase(v); setHalaman(1); }} />
              <div className="text-[13px] font-bold text-slate-400 whitespace-nowrap">{daftarTampil.length} data</div>
            </div>
          </div>

          <div className="relative">
          <LapisMemuat tampil={loading && daftarHalaman.length > 0} />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-max">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-8 py-5 text-[15px] font-bold text-black w-[80px]">NO</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black">NAMA DOSEN</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">STATUS DOSEN</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black">NIP</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black">JURUSAN / PRODI</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">SKS WAJIB</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">KELEBIHAN SKS</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">STATUS</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="text-[16px] text-slate-700 font-medium divide-y divide-slate-100">
                {daftarHalaman.length === 0 ? (
                  <tr>
                    <td colSpan="9" className="px-8 py-10 text-center text-slate-400 font-bold">
                      {loading ? <div className="flex justify-center py-4"><Spinner /></div> : pesanDataKosong(labelSemester)}
                    </td>
                  </tr>
                ) : (
                  daftarHalaman.map((item, index) => (
                    <tr key={item.idSdm} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-8 py-5">{mulaiIdx + index + 1}</td>
                      <td className="px-8 py-5">
                        <div className="text-black font-bold">{item.nama}</div>
                        {item.jenis !== 'tetap' && (
                          <div className="text-[13px] text-slate-500 font-medium mt-0.5">
                            {item.jenis === 'partime' ? 'Part-time: honor sesuai kontrak' : 'Honor tidak dihitung'}
                          </div>
                        )}
                      </td>
                      <td className="px-8 py-5 text-center">
                        <span className="bg-[#1687F5] text-white text-[12px] px-3 py-1 rounded-md font-bold tracking-wider">
                          {item.kelompok || (item.jenis === 'partime' ? 'PT' : '-')}
                        </span>
                      </td>
                      <td className="px-8 py-5 text-slate-600">{item.nip || '-'}</td>
                      <td className="px-8 py-5 text-slate-600 max-w-[260px]">{item.homebase || '-'}</td>
                      <td className="px-8 py-5 text-center font-bold">{item.sksWajib != null ? `${item.sksWajib} SKS` : '-'}</td>
                      <td className="px-8 py-5 text-center font-bold">{angka(item.sksKelebihan)} SKS</td>
                      <td className="px-8 py-5 text-center">
                        <BadgeVerifikasi label={item.statusVerifikasi} besar />
                      </td>
                      <td className="px-8 py-5 text-center flex justify-center">
                        <button
                          onClick={() => bukaDetail(item)}
                          className="flex items-center gap-2 px-5 py-2.5 border border-slate-300 rounded-lg hover:border-[#1687F5] hover:text-[#1687F5] hover:bg-blue-50 transition-all text-[15px] font-bold shadow-sm active:scale-95 cursor-pointer"
                        >
                          <i className="fa-regular fa-eye"></i> Lihat Detail
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </div>

          {daftarTampil.length > 0 && (
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 px-8 py-4 border-t border-slate-200 text-[13px] text-slate-600 font-medium">
              <span>
                Menampilkan {mulaiIdx + 1}–{Math.min(mulaiIdx + PER_HALAMAN, daftarTampil.length)} dari {daftarTampil.length} dosen
              </span>
              <div className="flex items-center gap-1">
                <button type="button" disabled={halamanAktif === 1} onClick={() => setHalaman(halamanAktif - 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-slate-50">Sebelumnya</button>
                {nomorHalaman[0] > 1 && <span className="px-1">…</span>}
                {nomorHalaman.map((n) => (
                  <button key={n} type="button" onClick={() => setHalaman(n)}
                    className={`min-w-[34px] px-2 py-1.5 rounded-lg border ${n === halamanAktif ? 'bg-[#1687F5] border-[#1687F5] text-white font-bold' : 'border-slate-300 hover:bg-slate-50'}`}>{n}</button>
                ))}
                {nomorHalaman[nomorHalaman.length - 1] < totalHalaman && <span className="px-1">…</span>}
                <button type="button" disabled={halamanAktif === totalHalaman} onClick={() => setHalaman(halamanAktif + 1)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 disabled:opacity-40 hover:bg-slate-50">Berikutnya</button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}