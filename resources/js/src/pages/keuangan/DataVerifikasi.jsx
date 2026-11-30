import { useState, useEffect } from 'react';
import { honorApi } from '../../HonorApi';

// Panel aksi Keuangan: Tolak (wajib alasan) / Setujui, atau penanda terkunci bila sudah terverifikasi.
function AksiVerifikasi({ status, catatan, peringatan, ringkasan, sibuk, galat, onSetujui, onTolak }) {
  const [modalTolak, setModalTolak] = useState(false);
  const [alasan, setAlasan] = useState('');
  const [salah, setSalah] = useState('');

  if (status === 'terverifikasi') {
    return (
      <div className="w-full md:w-[480px] self-end flex items-center justify-center gap-2 py-4 rounded-2xl bg-slate-100 text-slate-500 font-bold text-[14px] border border-slate-200">
        <i className="fa-solid fa-lock"></i> Data Telah Diverifikasi & Terkunci
      </div>
    );
  }

  const kirimTolak = async () => {
    if (alasan.trim().length < 3) {
      setSalah('Alasan penolakan wajib diisi.');
      return;
    }
    setSalah('');
    const berhasil = await onTolak(alasan.trim());
    if (berhasil) {
      setModalTolak(false);
      setAlasan('');
    }
  };

  const setujui = () => {
    if (window.confirm('Setujui dan verifikasi data honor ini? Setelah diverifikasi data terkunci.')) onSetujui();
  };

  return (
    <div className="w-full md:w-[480px] self-end flex flex-col gap-3">
      {ringkasan && <div className="text-[13px] text-slate-500 font-medium text-right">{ringkasan}</div>}
      {peringatan && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-[13px] font-medium px-4 py-3">{peringatan}</div>
      )}
      {status === 'ditolak' && catatan && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-600 text-[13px] font-medium px-4 py-3">
          Ditolak sebelumnya: {catatan}
        </div>
      )}
      {galat && <div className="rounded-xl border border-red-200 bg-red-50 text-red-600 text-[13px] font-medium px-4 py-3">{galat}</div>}
      <div className="flex items-center gap-4 w-full">
        <button
          disabled={sibuk}
          onClick={() => setModalTolak(true)}
          className="flex-1 py-3.5 px-6 rounded-2xl font-bold text-[15px] text-red-600 bg-red-50/70 border border-red-200 hover:bg-red-100/80 transition-all flex items-center justify-center gap-2.5 cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
        >
          <i className="fa-solid fa-xmark"></i>
          <span>Tolak Data</span>
        </button>
        <button
          disabled={sibuk}
          onClick={setujui}
          className="flex-1 py-3.5 px-6 rounded-2xl font-bold text-[15px] text-emerald-700 bg-emerald-50/80 border border-emerald-300 hover:bg-emerald-100/80 transition-all flex items-center justify-center gap-2.5 cursor-pointer shadow-sm active:scale-95 disabled:opacity-50"
        >
          <i className="fa-solid fa-check"></i>
          <span>{sibuk ? 'Menyimpan...' : 'Setujui & Verifikasi'}</span>
        </button>
      </div>

      {modalTolak && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-[460px] bg-white rounded-2xl shadow-xl p-6">
            <h3 className="text-[18px] font-extrabold text-black mb-1">Tolak Data Honor</h3>
            <p className="text-[13px] text-slate-500 font-medium mb-4">Tulis alasan agar data dapat diperbaiki dan dihitung ulang.</p>
            <textarea
              autoFocus
              rows={4}
              value={alasan}
              onChange={(e) => setAlasan(e.target.value)}
              placeholder="Contoh: tarif tidak sesuai SBM, tatap muka belum lengkap..."
              className="w-full border border-slate-300 rounded-xl px-4 py-3 text-[14px] font-medium focus:outline-none focus:border-[#1687F5]"
            />
            {(salah || galat) && <p className="text-[12px] text-red-600 font-medium mt-2">{salah || galat}</p>}
            <div className="flex justify-end gap-3 mt-5">
              <button
                disabled={sibuk}
                onClick={() => {
                  setModalTolak(false);
                  setSalah('');
                }}
                className="px-5 py-2.5 rounded-xl font-bold text-slate-600 border border-slate-300 hover:bg-slate-50 disabled:opacity-50"
              >
                Batal
              </button>
              <button
                disabled={sibuk}
                onClick={kirimTolak}
                className="px-5 py-2.5 rounded-xl font-bold text-white bg-red-500 hover:bg-red-600 disabled:opacity-50"
              >
                {sibuk ? 'Menyimpan...' : 'Kirim Penolakan'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

const rupiah = (n) => (n === null || n === undefined ? '-' : 'Rp ' + Math.round(Number(n)).toLocaleString('id-ID'));
const angka = (n) => (n === null || n === undefined ? '-' : Number(n).toLocaleString('id-ID', { maximumFractionDigits: 2 }));

// Badge status verifikasi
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

export default function DataVerifikasi() {
  const [semester, setSemester] = useState([]);
  const [selectedSemester, setSelectedSemester] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [dosenList, setDosenList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pesanError, setPesanError] = useState('');

  const [viewDetail, setViewDetail] = useState(false);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [errorDetail, setErrorDetail] = useState('');
  const [sibuk, setSibuk] = useState(false);
  const [galatAksi, setGalatAksi] = useState('');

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
        .daftar(selectedSemester, searchQuery)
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
    setGalatAksi('');
    setLoadingDetail(true);
    try {
      setDetail(await honorApi.detail(item.idSdm, selectedSemester));
    } catch (e) {
      setErrorDetail(e.message);
    } finally {
      setLoadingDetail(false);
    }
  };

  // simpan keputusan Keuangan; true bila berhasil
  const putuskan = async (status, catatan = '') => {
    if (!detail) return false;
    setSibuk(true);
    setGalatAksi('');
    try {
      const r = await honorApi.verifikasi('pengajaran', detail.idSdm, selectedSemester, status, catatan);
      setDetail((d) => ({ ...d, verifikasi: { ...d.verifikasi, ...r } }));
      setDosenList((l) => l.map((x) => (x.idSdm === detail.idSdm ? { ...x, statusVerifikasi: r.label } : x)));
      return true;
    } catch (e) {
      setGalatAksi(e.message);
      return false;
    } finally {
      setSibuk(false);
    }
  };

  const labelSemester = semester.find((s) => s.kode === selectedSemester)?.label || selectedSemester;

  // === TAMPILAN HALAMAN DETAIL ===
  if (viewDetail) {
    const rows = detail ? detail.kelas.flatMap((k) => pecahKelas(k, detail.kalikanTatapMuka)) : [];
    const ring = detail?.ringkasan;
    const tetap = detail?.jenis === 'tetap';

    return (
      <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
        <div className="w-full">
          <button
            onClick={() => setViewDetail(false)}
            className="flex items-center gap-3 px-5 py-2.5 border border-slate-300 rounded-lg bg-white text-slate-700 font-bold hover:bg-slate-50 transition-colors mb-8 shadow-sm text-[15px] cursor-pointer"
          >
            <i className="fa-solid fa-arrow-left text-[#1687F5]"></i>
            Kembali ke Verifikasi Honor
          </button>

          {loadingDetail && <p className="text-slate-400 font-bold">Memuat rincian...</p>}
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

              <div className="flex flex-col gap-8 w-full">
                <div className="w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-max">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider">MATA KULIAH</th>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">KELAS</th>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">METODE PENGAJARAN</th>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">JUMLAH DOSEN</th>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">KATEGORI SKS</th>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">SKS</th>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">TATAP MUKA</th>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-right">TARIF/SKS</th>
                        <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-right">SUBTOTAL</th>
                      </tr>
                    </thead>
                    <tbody className="text-[14px] md:text-[15px] text-slate-700 font-medium">
                      {rows.map((item, idx) => (
                        <tr
                          key={idx}
                          className={`hover:bg-slate-50 transition-colors ${
                            item.indukSplit ? 'border-b border-dashed border-orange-200' : 'border-b border-slate-100'
                          } ${
                            item.kategori === '50%' ? 'bg-orange-50/25' : item.kategori === '0%' || item.kategori === 'WAJIB' ? 'bg-slate-50/40 text-slate-400' : ''
                          }`}
                        >
                          <td className="px-6 py-5">
                            {item.anakSplit ? (
                              <div className="flex items-center gap-2.5 pl-4">
                                <span className="text-orange-400 font-bold text-[16px] leading-none">↳</span>
                                <div>
                                  <div className="font-bold text-slate-700">{item.mataKuliah}</div>
                                  {item.kodeMk && <div className="text-[12px] text-slate-400 font-semibold tracking-wide">{item.kodeMk}</div>}
                                  <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-orange-100/80 text-orange-700 text-[11px] font-bold">
                                    Sisa Split ({item.infoSplit})
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div>
                                <div className="font-bold text-slate-900">{item.mataKuliah}</div>
                                {item.kodeMk && <div className="text-[12px] text-slate-400 font-semibold tracking-wide">{item.kodeMk}</div>}
                                {item.indukSplit && (
                                  <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#1687F5] text-[11px] font-bold">
                                    <i className="fa-solid fa-code-branch text-[10px]"></i>
                                    Split Kuota ({item.infoSplit})
                                  </span>
                                )}
                                {item.catatan && <div className="text-[11px] text-amber-600 mt-1 max-w-[280px] font-medium">{item.catatan}</div>}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-5 text-center">
                            <span
                              className={`inline-block px-3 py-1 border rounded-md font-bold text-[12px] ${
                                (item.kelas || '').includes('MSU')
                                  ? 'border-red-200 text-red-600 bg-red-50'
                                  : (item.kelas || '').includes('CIT')
                                  ? 'border-blue-200 text-blue-700 bg-blue-50'
                                  : 'border-slate-300 text-slate-700 bg-slate-100'
                              }`}
                            >
                              {item.kelas}
                            </span>
                          </td>
                          <td className="px-6 py-5 text-center text-slate-600 font-medium">{item.tipeKelas || '-'}</td>
                          <td className="px-6 py-5 text-center font-bold text-slate-800">{item.jumlahDosen ?? '-'}</td>
                          <td className="px-6 py-5 text-center">
                            <span className={`px-3 py-1.5 border rounded-md font-bold text-[11px] md:text-[12px] whitespace-nowrap ${GAYA_KATEGORI[item.kategori]}`}>
                              {LABEL_KATEGORI[item.kategori]}
                            </span>
                          </td>
                          <td className={`px-6 py-5 text-center font-bold ${item.kategori === '50%' ? 'text-orange-600' : item.kategori === '100%' ? 'text-[#1687F5]' : ''}`}>
                            {angka(item.sksBagian)} SKS
                          </td>
                          <td className="px-6 py-5 text-center text-slate-500">{item.tatapMuka != null ? `${item.tatapMuka} Minggu` : '-'}</td>
                          <td className="px-6 py-5 text-right">
                            {item.kategori === '50%' ? (
                              <div>
                                <div className="text-slate-400 line-through text-[12px]">{rupiah(item.tarif)}</div>
                                <div className="text-orange-600 font-bold">{rupiah(item.tarifEfektif)}</div>
                              </div>
                            ) : item.kategori === '0%' ? (
                              <div>
                                <div className="text-slate-400 line-through text-[12px]">{rupiah(item.tarif)}</div>
                                <div className="text-slate-400 font-bold">Rp 0</div>
                              </div>
                            ) : item.kategori === '100%' || item.kategori === 'TUNDA' ? (
                              <span className="text-slate-500">{rupiah(item.tarif)}</span>
                            ) : (
                              <span className="text-slate-400">-</span>
                            )}
                          </td>
                          <td className="px-6 py-5 text-right font-bold text-black">
                            {item.subtotal === null ? <span className="text-slate-400 font-normal">-</span> : item.subtotal > 0 ? rupiah(item.subtotal) : <span className="text-slate-400 font-normal">Rp 0</span>}
                          </td>
                        </tr>
                      ))}

                      <tr className="bg-slate-100/50 border-t-2 border-slate-300">
                        <td colSpan="5" className="px-6 py-5 text-right font-extrabold text-slate-800 text-[15px]">TOTAL KESELURUHAN</td>
                        <td className="px-6 py-5 text-center font-extrabold text-[#1687F5] text-[15px]">{angka(ring.sksBebanLebih)} SKS</td>
                        <td colSpan="2"></td>
                        <td className="px-6 py-5 text-right font-extrabold text-black text-[15px]">{tetap ? rupiah(ring.bruto) : '-'}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Kotak Ringkasan Pembayaran */}
                <div className="w-full md:w-[480px] self-end bg-white border-2 border-slate-100 rounded-2xl p-8 shadow-sm">
                  <h3 className="text-[18px] font-extrabold text-black mb-6 border-b border-slate-100 pb-4">Ringkasan Pembayaran</h3>

                  <div className="flex justify-between items-center mb-4">
                    <span className="text-[15px] text-slate-600 font-medium">Beban Mengajar Wajib</span>
                    <span className="text-[15px] text-slate-400 font-bold">
                      {detail.sksWajib != null ? `${detail.sksWajib} SKS` : '-'} (Tidak dihitung)
                    </span>
                  </div>
                  <div className="flex justify-between items-center mb-4">
                    <span className="text-[15px] text-slate-600 font-medium">SKS Selesai / Beban Lebih</span>
                    <span className="text-[15px] text-slate-700 font-bold">
                      {angka(ring.sksSelesai)} / {angka(ring.sksBebanLebih)} SKS
                    </span>
                  </div>

                  <div className="flex justify-between items-center mb-6">
                    <span className="text-[15px] text-slate-600 font-medium">Honor Bruto</span>
                    <span className="text-[15px] text-black font-bold">{tetap ? rupiah(ring.bruto) : '-'}</span>
                  </div>
                  <div className="flex justify-between items-center mb-8">
                    <span className="text-[15px] text-slate-600 font-medium">Potongan PPh ({detail.pphPersen}%)</span>
                    <span className="text-[15px] text-red-500 font-bold">{tetap ? `-${rupiah(ring.pph)}` : '-'}</span>
                  </div>

                  <div className="border-t-2 border-dashed border-slate-200 my-6"></div>

                  <div className="flex justify-between items-center bg-blue-50 p-4 rounded-xl">
                    <span className="text-[18px] text-[#1687F5] font-extrabold">Honor Netto</span>
                    <span className="text-[18px] text-[#1687F5] font-extrabold">{tetap ? rupiah(ring.netto) : '-'}</span>
                  </div>

                  {ring.honorTertunda && (
                    <p className="text-[12px] text-amber-600 font-medium mt-4">
                      Sebagian kelas honornya ditunda (lihat catatan pada kelas), sehingga bruto belum lengkap.
                    </p>
                  )}
                </div>

                <AksiVerifikasi
                  status={detail.verifikasi.status}
                  catatan={detail.verifikasi.catatan}
                  sibuk={sibuk}
                  galat={galatAksi}
                  peringatan={
                    !tetap
                      ? 'Dosen ini bukan dosen tetap: honor tidak dihitung dari kelebihan SKS. Pastikan data sudah benar sebelum menyetujui.'
                      : ring.perluCek > 0 || ring.honorTertunda
                      ? 'Ada kelas yang belum bisa dihitung honornya (perlu cek manual atau honor ditunda). Periksa catatan pada kelas sebelum menyetujui.'
                      : null
                  }
                  ringkasan={tetap ? `Honor bruto yang akan diverifikasi: ${rupiah(ring.bruto)}` : null}
                  onSetujui={() => putuskan('terverifikasi')}
                  onTolak={(alasan) => putuskan('ditolak', alasan)}
                />
              </div>

              <p className="mt-8 text-[13px] text-slate-500 flex items-center gap-2 font-medium">
                <i className="fa-solid fa-circle-info"></i>
                SKS di atas SKS wajib sampai maksimal dibayar 100%, lalu 4 SKS berikutnya 50%; kelas yang menabrak batas dipecah otomatis.
                {detail.kalikanTatapMuka ? ' Subtotal = SKS × tarif × tatap muka realisasi (minggu).' : ' Subtotal = SKS × tarif (tanpa pengali tatap muka).'}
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
            <h1 className="text-[28px] font-extrabold text-black mb-2">Verifikasi Honorarium Dosen</h1>
            <p className="text-[16px] text-slate-600 font-medium">Pemeriksaan dan persetujuan perhitungan kelebihan SKS mengajar.</p>
          </div>

          <div className="flex items-center bg-white border border-slate-300 rounded-lg px-4 py-2.5 shadow-sm">
            <i className="fa-solid fa-filter text-slate-400 mr-3 text-[15px]"></i>
            <select
              value={selectedSemester}
              onChange={(e) => setSelectedSemester(e.target.value)}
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
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white border border-slate-300 rounded-full text-[14px] font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1687F5] focus:ring-2 focus:ring-blue-50 transition-all shadow-sm"
              />
            </div>
            <div className="text-[13px] font-bold text-slate-400">Menampilkan {dosenList.length} data</div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-max">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-8 py-5 text-[15px] font-bold text-black w-[80px]">NO</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black">NAMA DOSEN</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">STATUS DOSEN</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black">NIP</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">SKS WAJIB</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">KELEBIHAN SKS</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">STATUS</th>
                  <th className="px-8 py-5 text-[15px] font-bold text-black text-center">AKSI</th>
                </tr>
              </thead>
              <tbody className="text-[16px] text-slate-700 font-medium divide-y divide-slate-100">
                {dosenList.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="px-8 py-10 text-center text-slate-400 font-bold">
                      {loading ? 'Memuat data...' : `Belum ada data untuk ${labelSemester}. Jalankan Sinkronisasi di dashboard.`}
                    </td>
                  </tr>
                ) : (
                  dosenList.map((item, index) => (
                    <tr key={item.idSdm} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-8 py-5">{index + 1}</td>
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
                      <td className="px-8 py-5 text-center font-bold">{item.sksWajib != null ? `${item.sksWajib} SKS` : '-'}</td>
                      <td className="px-8 py-5 text-center font-bold">{angka(item.sksBebanLebih)} SKS</td>
                      <td className="px-8 py-5 text-center">
                        <BadgeVerifikasi label={item.statusVerifikasi} besar />
                      </td>
                      <td className="px-8 py-5 text-center flex justify-center">
                        <button
                          onClick={() => bukaDetail(item)}
                          className={`flex items-center gap-2 px-5 py-2.5 rounded-lg transition-all text-[15px] font-bold shadow-sm active:scale-95 cursor-pointer ${
                            item.statusVerifikasi === 'Terverifikasi'
                              ? 'bg-white border border-slate-300 text-slate-600 hover:border-[#1687F5] hover:text-[#1687F5]'
                              : 'bg-[#1687F5] border border-[#1687F5] text-white hover:bg-blue-600'
                          }`}
                        >
                          <i className="fa-regular fa-eye"></i> {item.statusVerifikasi === 'Terverifikasi' ? 'Lihat' : 'Verifikasi'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}