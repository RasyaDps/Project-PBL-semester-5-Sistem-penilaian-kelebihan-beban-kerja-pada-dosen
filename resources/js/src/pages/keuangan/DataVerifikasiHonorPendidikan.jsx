import { pesanDataKosong } from '../../pesanKosong';
import { Spinner, LapisMemuat } from '../../Memuat';
import React, { useState, useEffect } from 'react';
import { honorApi } from '../../HonorApi';
import FilterJurusan, { cocokJurusan } from '../../FilterJurusan';
import { konfirmasi } from '../../Dialog';

const PER_HALAMAN = 10;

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

  const setujui = async () => {
    const ya = await konfirmasi('Setujui dan verifikasi data honor ini? Setelah diverifikasi data terkunci.', {
      judul: 'Verifikasi Honor',
      tombolYa: 'Ya, Verifikasi',
    });
    if (ya) onSetujui();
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

const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

// Badge status verifikasi Keuangan
function BadgeVerifikasi({ label }) {
  if (label === 'Terverifikasi') {
    return (
      <span className="inline-flex px-3 py-1.5 rounded-full border border-green-200 bg-green-50 text-green-600 text-[12px] font-bold">
        <i className="fa-solid fa-circle-check mr-1.5 self-center"></i> Terverifikasi
      </span>
    );
  }
  if (label === 'Ditolak') {
    return (
      <span className="inline-flex px-3 py-1.5 rounded-full border border-red-200 bg-red-50 text-red-600 text-[12px] font-bold">
        <i className="fa-solid fa-circle-xmark mr-1.5 self-center"></i> Ditolak
      </span>
    );
  }
  return (
    <span className="inline-flex px-3 py-1.5 rounded-full border border-amber-200 bg-amber-50 text-amber-600 text-[12px] font-bold">
      <i className="fa-solid fa-clock mr-1.5 self-center"></i> Menunggu Verifikasi
    </span>
  );
}

// Badge simpulan asesor BKD SISTER (M = memenuhi); selain M honor non-pengajaran ditahan
const BadgeSimpulanBkd = ({ simpulan }) => {
  if (!simpulan) return null;
  const gaya = {
    m: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    bukan_m: 'bg-amber-50 text-amber-700 border-amber-200',
    tidak_ada: 'bg-amber-50 text-amber-700 border-amber-200',
    belum: 'bg-slate-100 text-slate-500 border-slate-200',
  }[simpulan.kode] || 'bg-slate-100 text-slate-500 border-slate-200';
  const teks = simpulan.kode === 'm' ? 'BKD SISTER: M'
    : simpulan.kode === 'bukan_m' ? `BKD SISTER: ${simpulan.label}, honor ditahan`
    : simpulan.kode === 'tidak_ada' ? 'BKD SISTER: laporan tidak ada, honor ditahan'
    : 'BKD SISTER: belum ditarik';
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-bold border ${gaya}`}>{teks}</span>
  );
};

export default function DataHonorPendidikanKeuangan() {
  // Filter atas
  const [semester, setSemester] = useState([]);
  const [filterPeriode, setFilterPeriode] = useState('');
  const [filterJurusan, setFilterJurusan] = useState('');
  const [halaman, setHalaman] = useState(1);

  // Tab, pencarian, kategori
  const [activeTab, setActiveTab] = useState('Pendidikan');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('Semua');

  // Data dari API
  const [dataHonor, setDataHonor] = useState([]);
  const [loading, setLoading] = useState(false);
  const [pesanError, setPesanError] = useState('');

  // Halaman detail
  const [viewDetail, setViewDetail] = useState(false);
  const [detail, setDetail] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galatAksi, setGalatAksi] = useState('');

  const categoriesPendidikan = [
    'Semua',
    'Pembimbing Utama Tesis',
    'Pembimbing Pendamping Tesis',
    'Pembimbing Skripsi/TA',
    'Pembimbing PKL/Magang',
    'Penguji Tesis',
    'Penguji Skripsi/TA',
    'Pembimbing Akademik',
  ];
  const categoriesPenunjang = ['Semua', 'Penguji Seminar Proposal Mhs Skripsi/TA/Tesis'];
  const currentCategories = activeTab === 'Pendidikan' ? categoriesPendidikan : categoriesPenunjang;

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setActiveCategory('Semua');
  };

  // daftar periode
  useEffect(() => {
    honorApi
      .semester()
      .then((daftar) => {
        setSemester(daftar);
        const terkini = daftar.find((s) => s.terkini) || daftar[0];
        if (terkini) setFilterPeriode(terkini.kode);
      })
      .catch((e) => setPesanError(e.message));
  }, []);

  // data honor (berubah bila periode/jurusan berganti)
  useEffect(() => {
    if (!filterPeriode) return;
    let batal = false;
    setLoading(true);
    setPesanError('');
    honorApi
      .nonPengajaranDaftar(filterPeriode)
      .then((r) => {
        if (batal) return;
        setDataHonor(Array.isArray(r.data) ? r.data : []);
      })
      .catch((e) => !batal && setPesanError(e.message))
      .finally(() => !batal && setLoading(false));
    return () => {
      batal = true;
    };
  }, [filterPeriode]);

  useEffect(() => {
    setHalaman(1);
  }, [filterJurusan, filterPeriode, searchQuery, activeTab, activeCategory]);

  const bukaDetail = async (item) => {
    setLoadingDetail(true);
    setPesanError('');
    setGalatAksi('');
    try {
      setDetail(await honorApi.nonPengajaranDetail(item.idSdm, filterPeriode));
      setViewDetail(true);
    } catch (e) {
      setPesanError(e.message);
    } finally {
      setLoadingDetail(false);
    }
  };

  // simpan keputusan Keuangan untuk SATU tab (Pendidikan atau Penunjang) dosen ini; true bila berhasil
  const putuskan = async (status, catatan = '') => {
    if (!detail) return false;
    const kunci = activeTab === 'Pendidikan' ? 'pendidikan' : 'penunjang';
    const kolomDaftar = kunci === 'pendidikan' ? 'statusVerifikasiPendidikan' : 'statusVerifikasiPenunjang';
    setSibuk(true);
    setGalatAksi('');
    try {
      // 'non-pengajaran' = tab Pendidikan; 'penunjang' = tab Penunjang
      const r = await honorApi.verifikasi(kunci === 'pendidikan' ? 'non-pengajaran' : 'penunjang', detail.idSdm, filterPeriode, status, catatan);
      setDetail((d) => ({ ...d, verifikasiKategori: { ...d.verifikasiKategori, [kunci]: { ...d.verifikasiKategori?.[kunci], ...r } } }));
      setDataHonor((l) => l.map((x) => (x.idSdm === detail.idSdm ? { ...x, [kolomDaftar]: r.label } : x)));
      return true;
    } catch (e) {
      setGalatAksi(e.message);
      return false;
    } finally {
      setSibuk(false);
    }
  };

  // Logika filter: tiap dosen membawa daftar kegiatan dan bruto per tab
  const kunciTab = activeTab === 'Pendidikan' ? 'pendidikan' : 'penunjang';
  const filteredData = dataHonor
    .map((item) => ({
      ...item,
      displayKegiatan: item[kunciTab].kegiatan,
      displayBruto: item[kunciTab].bruto,
      displayStatus: kunciTab === 'pendidikan' ? item.statusVerifikasiPendidikan : item.statusVerifikasiPenunjang,
    }))
    .filter((item) => {
      if (item.displayKegiatan.length === 0) return false;
      if (!item.nama.toLowerCase().includes(searchQuery.toLowerCase())) return false;
      if (!cocokJurusan(item.jurusan, filterJurusan)) return false;
      return activeCategory === 'Semua' || item.displayKegiatan.includes(activeCategory);
    });

  const totalHalaman = Math.max(1, Math.ceil(filteredData.length / PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const mulaiIdx = (halamanAktif - 1) * PER_HALAMAN;
  const daftarHalaman = filteredData.slice(mulaiIdx, mulaiIdx + PER_HALAMAN);
  const nomorHalaman = (() => {
    const a = Math.max(1, Math.min(halamanAktif - 2, totalHalaman - 4));
    const b = Math.min(totalHalaman, a + 4);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  })();

  const labelPeriode = semester.find((s) => s.kode === filterPeriode)?.label || filterPeriode;

  // ================= HALAMAN DETAIL =================
  if (viewDetail && detail) {
    const filteredGroups = detail.grup.filter((g) => g.tab === activeTab);
    // status, catatan, dan waktu verifikasi khusus tab yang sedang dibuka
    const vTab = detail.verifikasiKategori?.[kunciTab] || detail.verifikasi;
    const tabBruto = filteredGroups.reduce((acc, g) => acc + g.totalSubtotal, 0);
    const tabPph = Math.round((tabBruto * (detail.pphPersen || 0)) / 100);
    const tabNetto = tabBruto - tabPph;
    const stringPenjumlahan = filteredGroups.map((g) => rp(g.totalSubtotal)).join(' + ');
    const jabGol = [detail.jabatan, detail.golongan && `Gol ${detail.golongan}`].filter(Boolean).join(' · ');

    return (
      <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
        <div className="w-full">
          <button
            onClick={() => setViewDetail(false)}
            className="flex items-center gap-3 px-5 py-2.5 border border-slate-300 rounded-lg bg-white text-slate-700 font-bold hover:bg-slate-50 transition-colors mb-8 shadow-sm text-[15px]"
          >
            <i className="fa-solid fa-arrow-left"></i>
            Kembali ke Verifikasi Honor
          </button>

          <div className="mb-8">
            <div className="flex flex-wrap items-center gap-4 mb-2">
              <h1 className="text-[26px] font-extrabold text-black">Detail Verifikasi — {detail.nama}</h1>
              <BadgeVerifikasi label={vTab.label} />
              <BadgeSimpulanBkd simpulan={detail.simpulanBkd} />
            </div>
            <div className="flex flex-wrap items-center gap-3 text-slate-600 font-medium text-[15px]">
              <span>NIP. {detail.nip || '-'}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
              <span>{detail.jabatan || '-'}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
              <span className="font-bold text-[#1687F5]">{detail.golongan ? `Gol ${detail.golongan}` : '-'}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
              <span>{detail.semester.label}</span>
            </div>
            {vTab.catatan && (
              <p className="mt-2 text-[13px] text-slate-500">Catatan keuangan ({activeTab}): {vTab.catatan}</p>
            )}
          </div>

          <div className="bg-white border border-slate-200 p-8 rounded-2xl shadow-sm">
            {filteredGroups.length === 0 && (
              <p className="text-center text-slate-400 font-bold py-6">Tidak ada kegiatan pada tab ini.</p>
            )}

            {filteredGroups.map((group, gIdx) => (
              <div key={gIdx} className="mb-8 border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px] border-collapse">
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
                          <td className="px-5 py-3 font-bold text-slate-800 w-[18%]">{group.jenis}</td>
                          {group.baris.some((r) => r.kategoriDosen) && <td className="px-5 py-3">{row.kategoriDosen || '-'}</td>}
                          <td className="px-5 py-3 w-[27%]">{row.judul || '-'}</td>
                          <td className="px-5 py-3">{row.mahasiswa || '-'}</td>
                          <td className="px-5 py-3 text-center">{row.sks ?? '-'}</td>
                          <td className="px-5 py-3">{row.status || '-'}</td>
                          <td className="px-5 py-3 text-[12px] text-slate-500 max-w-[260px]">{row.keterangan || '-'}</td>
                          <td className="px-5 py-3 text-right">
                            {row.tarif}
                          </td>
                          <td className="px-5 py-3 text-right font-bold text-slate-900">
                            {row.statusHonor === 'dibayar' ? rp(row.subtotal) : '-'}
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
            ))}

            <div className="bg-slate-200 border border-slate-300 rounded-xl p-6 flex flex-col md:flex-row justify-between items-center mt-10">
              <div className="w-full md:w-auto">
                <div className="text-[14px] text-slate-600 font-bold mb-3">Ringkasan Honor Bruto</div>
                <div className="text-[14px] text-slate-700 mt-1 flex flex-wrap items-center gap-2 font-medium">
                  <span>
                    Bruto :{' '}
                    <span className="font-bold text-slate-900">
                      {stringPenjumlahan ? `${stringPenjumlahan} = ` : ''}
                      {rp(tabBruto)}
                    </span>
                  </span>
                  <span className="text-slate-400 mx-2">|</span>
                  <span>
                    Potongan PPH 21 ({detail.pphPersen}%) :{' '}
                    <span className="font-bold text-red-500">-{rp(tabPph)}</span>
                  </span>
                </div>
              </div>
              <div className="w-full md:w-auto text-left md:text-right border-t md:border-t-0 md:border-l border-slate-400 pt-4 md:pt-0 md:pl-8 mt-4 md:mt-0">
                <div className="text-[12px] text-slate-500 font-bold uppercase tracking-wider mb-1">Total Netto</div>
                <div className="text-[22px] font-black text-[#1687F5]">{rp(tabNetto)}</div>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-slate-200 flex flex-col">
              <AksiVerifikasi
                status={vTab.status}
                catatan={vTab.catatan}
                sibuk={sibuk}
                galat={galatAksi}
                peringatan={
                  filteredGroups.some((g) => g.baris.some((b) => b.statusHonor === 'cek'))
                    ? 'Ada kegiatan yang honornya belum bisa dihitung (data pendukung belum lengkap, mis. seminar proposal). Kegiatan itu belum masuk total. Periksa sebelum menyetujui.'
                    : null
                }
                ringkasan={`Verifikasi hanya untuk tab ${activeTab} dosen ini pada ${detail.semester.label}: bruto ${rp(tabBruto)}. Tab lain diverifikasi terpisah.`}
                onSetujui={() => putuskan('terverifikasi')}
                onTolak={(alasan) => putuskan('ditolak', alasan)}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ================= HALAMAN DAFTAR =================
  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8 relative">
      <div className="w-full">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-end mb-8 gap-6">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Verifikasi Honor Dosen Pendidikan & Penunjang</h1>
            <p className="text-[15px] text-slate-500 font-medium">
              Verifikasi dan persetujuan pencairan honorarium bimbingan dan kegiatan non-pengajaran.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-bold text-slate-700">Jurusan</label>
              <FilterJurusan value={filterJurusan} onChange={setFilterJurusan} />
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-[13px] font-bold text-slate-700">Periode</label>
              <div className="relative">
                <select
                  value={filterPeriode}
                  onChange={(e) => setFilterPeriode(e.target.value)}
                  className="bg-white border border-slate-300 rounded-xl pl-4 pr-10 py-2.5 text-[14px] font-bold text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all appearance-none cursor-pointer shadow-sm min-w-[180px]"
                >
                  {semester.map((s) => (
                    <option key={s.kode} value={s.kode}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-slate-500">
                  <i className="fa-solid fa-chevron-down text-[12px]"></i>
                </div>
              </div>
            </div>
          </div>
        </div>

        {pesanError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-600 text-[13px] font-medium">{pesanError}</div>
        )}

        <div className="flex items-center gap-6 border-b border-slate-300 mb-6">
          <button
            onClick={() => handleTabChange('Pendidikan')}
            className={`pb-3 text-[16px] font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'Pendidikan' ? 'text-[#1687F5] border-[#1687F5]' : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}
          >
            <i className="fa-solid fa-graduation-cap"></i> Pendidikan
          </button>
          <button
            onClick={() => handleTabChange('Penunjang')}
            className={`pb-3 text-[16px] font-bold transition-all border-b-2 flex items-center gap-2 ${
              activeTab === 'Penunjang' ? 'text-[#1687F5] border-[#1687F5]' : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}
          >
            <i className="fa-solid fa-chalkboard-user"></i> Penunjang
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm flex flex-col">
          <div className="p-6 border-b border-slate-100 flex flex-col xl:flex-row justify-between items-start xl:items-center gap-4 bg-slate-50/50">
            <div className="relative w-full xl:w-[280px] shrink-0">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                <i className="fa-solid fa-magnifying-glass text-slate-400 text-[14px]"></i>
              </div>
              <input
                type="text"
                placeholder="Cari nama dosen..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-300 rounded-full text-[14px] focus:outline-none focus:border-[#1687F5] transition-all font-medium placeholder:text-slate-400 shadow-sm"
              />
            </div>

            <div className="flex items-center gap-2 overflow-x-auto w-full pb-2 xl:pb-0 hide-scrollbar">
              {currentCategories.map((cat, idx) => (
                <button
                  key={idx}
                  onClick={() => setActiveCategory(cat)}
                  className={`whitespace-nowrap px-4 py-2 rounded-full text-[13px] font-bold border transition-all active:scale-95 ${
                    activeCategory === cat
                      ? 'bg-[#1687F5] border-[#1687F5] text-white shadow-md shadow-blue-500/20'
                      : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="relative">
          <LapisMemuat tampil={loading && filteredData.length > 0} />
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-max">
              <thead className="bg-white border-b border-slate-200">
                <tr>
                  <th className="px-6 py-4 text-[13px] font-bold text-slate-500 w-[60px]">No</th>
                  <th className="px-6 py-4 text-[13px] font-bold text-slate-500">Nama Dosen</th>
                  <th className="px-6 py-4 text-[13px] font-bold text-slate-500">Jenis Kegiatan</th>
                  <th className="px-6 py-4 text-[13px] font-bold text-slate-500 text-right">Honor Bruto</th>
                  <th className="px-6 py-4 text-[13px] font-bold text-slate-500 text-center">Status Keuangan</th>
                  <th className="px-6 py-4 text-[13px] font-bold text-slate-500 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="text-[14px] text-slate-700 font-medium divide-y divide-slate-100">
                {filteredData.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-6 py-10 text-center text-slate-400 font-bold">
                      {loading
                        ? <div className="flex justify-center py-4"><Spinner /></div>
                        : pesanDataKosong(labelPeriode, { awalan: 'Tidak ada data untuk' })}
                    </td>
                  </tr>
                ) : (
                  daftarHalaman.map((item, index) => (
                    <tr key={item.idSdm} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-5 font-bold text-slate-400">{mulaiIdx + index + 1}</td>

                      <td className="px-6 py-5">
                        <div className="font-bold text-slate-900 mb-0.5">{item.nama}</div>
                        <div className="text-[12px] text-[#1687F5] font-bold mb-0.5">{item.jurusan || 'Jurusan/Prodi belum terisi'}</div>
                        <div className="text-[13px] text-slate-500 flex items-center gap-1.5">
                          <span>{item.jabatan || '-'}</span>
                          <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                          <span className="font-bold text-slate-600">{item.golongan ? `Gol ${item.golongan}` : '-'}</span>
                          <span className="w-1 h-1 rounded-full bg-slate-300"></span>
                          <span>{item.displayKegiatan.length} Kegiatan</span>
                        </div>
                      </td>

                      <td className="px-6 py-5">
                        <div className="flex flex-wrap items-center gap-2">
                          {item.displayKegiatan.slice(0, 3).map((keg, kIndex) => (
                            <span
                              key={kIndex}
                              className="px-3 py-1 bg-white border border-slate-200 text-slate-600 text-[12px] font-bold rounded-full shadow-sm"
                            >
                              {keg}
                            </span>
                          ))}
                          {item.displayKegiatan.length > 3 && (
                            <span className="px-3 py-1 bg-slate-100 border border-slate-200 text-slate-500 text-[12px] font-bold rounded-full">
                              +{item.displayKegiatan.length - 3} lainnya
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-6 py-5 text-right">
                        <div className="font-extrabold text-slate-900">{rp(item.displayBruto)}</div>
                      </td>

                      <td className="px-6 py-5 text-center">
                        <BadgeVerifikasi label={item.displayStatus} />
                      </td>

                      <td className="px-6 py-5 text-center">
                        <button
                          disabled={loadingDetail}
                          onClick={() => bukaDetail(item)}
                          className={`px-5 py-2 font-bold rounded-lg text-[13px] transition-all flex items-center gap-2 mx-auto shadow-sm active:scale-95 disabled:opacity-50 ${
                            item.displayStatus === 'Terverifikasi'
                              ? 'bg-white border border-slate-300 text-slate-600 hover:border-[#1687F5] hover:text-[#1687F5]'
                              : 'bg-[#1687F5] border border-[#1687F5] text-white hover:bg-blue-600'
                          }`}
                        >
                          <i className="fa-regular fa-eye"></i> {item.displayStatus === 'Terverifikasi' ? 'Lihat' : 'Verifikasi'}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </div>

          {filteredData.length > 0 && (
            <div className="flex flex-col md:flex-row items-center justify-between gap-3 px-8 py-4 border-t border-slate-200 text-[13px] text-slate-600 font-medium">
              <span>
                Menampilkan {mulaiIdx + 1}–{Math.min(mulaiIdx + PER_HALAMAN, filteredData.length)} dari {filteredData.length} dosen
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