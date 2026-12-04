import React, { useState, useEffect } from 'react';
import { tarifHonorApi } from '../../tarifHonorApi';
import TarifNonPengajaran from './TarifNonPengajaran';

const JENIS_LABEL = { REGULER: 'REGULER', KERJASAMA: 'KERJA SAMA', PASCASARJANA: 'PASCASARJANA' };
const FORM_TARIF_KOSONG = {
  jenis: 'REGULER',
  ptKerjasama: '',
  kodeKerjasama: '',
  jenisKelas: '',
  jabatan: '',
  honor: '',
  tanggalExpired: '',
};
const rupiah = (n) => Number(n || 0).toLocaleString('id-ID');

export default function MasterData() {
  const [activeTab, setActiveTab] = useState('tarif');
  
  // State untuk mengontrol Modal Tambah Tarif
  const [isModalTarifOpen, setIsModalTarifOpen] = useState(false);

  // State Filter Jenis Tarif
  const [filterJenis, setFilterJenis] = useState('Semua');

  // Data tarif dari database
  const [dataTarif, setDataTarif] = useState([]);
  const [opsi, setOpsi] = useState({ ptKerjasama: [], jenisKelas: [], jabatan: [] });
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');
  const [cari, setCari] = useState('');

  // Form tambah / edit tarif (editId = null berarti tambah baru)
  const [editId, setEditId] = useState(null);
  const [formTarif, setFormTarif] = useState(FORM_TARIF_KOSONG);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [pesanForm, setPesanForm] = useState('');

  // Sinkronisasi tarif dari Academia
  const [sinkron, setSinkron] = useState(false);
  const [hasilSinkron, setHasilSinkron] = useState(null);

  const handleSinkron = async () => {
    if (!confirm('Tarik semua tarif honor dari Academia?\n\nSeluruh isi tabel tarif saat ini (termasuk data seeder dan input manual) akan diganti dengan data dari Academia.')) return;
    setSinkron(true);
    setHasilSinkron(null);
    setPesanError('');
    try {
      const r = await tarifHonorApi.sinkronAcademia();
      setHasilSinkron(r);
      await muatData();
    } catch (e) {
      setPesanError(e.message);
    } finally {
      setSinkron(false);
    }
  };

  const muatData = async () => {
    setLoading(true);
    setPesanError('');
    try {
      const [daftar, saran] = await Promise.all([tarifHonorApi.daftar(), tarifHonorApi.opsi()]);
      setDataTarif(daftar);
      setOpsi(saran);
    } catch (e) {
      setPesanError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    muatData();
  }, []);

  const bukaTambah = () => {
    setEditId(null);
    setFormTarif(FORM_TARIF_KOSONG);
    setErrors({});
    setPesanForm('');
    setIsModalTarifOpen(true);
  };

  const bukaEdit = (item) => {
    setEditId(item.id);
    setFormTarif({
      jenis: item.jenis || '',
      ptKerjasama: item.ptKerjasama || '',
      kodeKerjasama: item.kodeKerjasama || '',
      jenisKelas: item.jenisKelas || '',
      jabatan: item.jabatan || '',
      honor: String(item.honor ?? ''),
      tanggalExpired: item.expired || '',
    });
    setErrors({});
    setPesanForm('');
    setIsModalTarifOpen(true);
  };

  const handleSaveTarif = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setPesanForm('');

    const payload = editId
      ? {
          honor: formTarif.honor === '' ? null : Number(formTarif.honor),
          tanggal_expired: formTarif.tanggalExpired,
        }
      : {
      jenis: formTarif.jenis,
      pt_kerjasama: formTarif.ptKerjasama,
      kode_kerjasama: formTarif.kodeKerjasama,
      jenis_kelas: formTarif.jenisKelas,
      jabatan_golongan: formTarif.jabatan,
      honor: formTarif.honor === '' ? null : Number(formTarif.honor),
      tanggal_expired: formTarif.tanggalExpired,
    };

    try {
      const res = editId ? await tarifHonorApi.ubah(editId, payload) : await tarifHonorApi.tambah(payload);
      await muatData();
      setIsModalTarifOpen(false);
      alert(res.message);
    } catch (err) {
      setErrors(err.errors || {});
      setPesanForm(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteTarif = async (id) => {
    if (!confirm("Apakah Anda yakin ingin menghapus data tarif ini?")) return;
    try {
      await tarifHonorApi.hapus(id);
      await muatData();
    } catch (e) {
      setPesanError(e.message);
    }
  };

  // Logic Filtering Tabel
  const filteredTarifData = dataTarif.filter((item) => {
    if (filterJenis !== 'Semua' && (item.jenis || '').toUpperCase() !== filterJenis.toUpperCase()) return false;
    const q = cari.trim().toLowerCase();
    if (!q) return true;
    return [item.jenisKelas, item.jabatan, item.ptKerjasama].some((v) => (v || '').toLowerCase().includes(q));
  });

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8 relative">
      <div className="w-full">
        
        {/* Header Halaman Utama */}
        <div className="mb-6">
          <h1 className="text-[28px] font-extrabold text-black mb-2">Master Data Sistem</h1>
          <p className="text-[15px] text-slate-500 font-medium">
            Kelola referensi tarif honorarium dan dokumen peraturan (Perdir) yang berlaku.
          </p>
        </div>

        {/* TABS NAVIGASI */}
        <div className="flex gap-4 border-b border-slate-200 mb-8">
          <button
            onClick={() => setActiveTab('tarif')}
            className={`pb-4 px-2 text-[15px] font-bold transition-all border-b-[3px] ${
              activeTab === 'tarif'
                ? 'border-[#1687F5] text-[#1687F5]'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <i className="fa-solid fa-money-check-dollar mr-2"></i>
            Master Tarif SKS
          </button>
          
          <button
            onClick={() => setActiveTab('nonPengajaran')}
            className={`pb-4 px-2 text-[15px] font-bold transition-all border-b-[3px] ${
              activeTab === 'nonPengajaran'
                ? 'border-[#1687F5] text-[#1687F5]'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <i className="fa-solid fa-users-line mr-2"></i>
            Tarif Non-Pengajaran
          </button>

          <button
            onClick={() => setActiveTab('perdir')}
            className={`pb-4 px-2 text-[15px] font-bold transition-all border-b-[3px] ${
              activeTab === 'perdir'
                ? 'border-[#1687F5] text-[#1687F5]'
                : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
            }`}
          >
            <i className="fa-solid fa-file-contract mr-2"></i>
            Dokumen Perdir
          </button>
        </div>

        {/* TAB 1: MASTER TARIF SKS */}
        {activeTab === 'tarif' && (
          <div className="animate-fadeIn">
            {/* Action Bar & Dropdown Filtering */}
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
              
              <div className="flex items-center gap-4">
                <h2 className="text-[18px] font-bold text-slate-800">Tabel Tarif Honorarium</h2>
                
                {/* Dropdown Filtering */}
                <div className="flex items-center bg-white border border-slate-300 rounded-xl px-3.5 py-2 shadow-sm">
                  <i className="fa-solid fa-filter text-slate-400 mr-2.5 text-[13px]"></i>
                  <select 
                    value={filterJenis}
                    onChange={(e) => setFilterJenis(e.target.value)}
                    className="bg-transparent text-[13.5px] font-bold text-slate-700 focus:outline-none cursor-pointer"
                  >
                    <option value="Semua">Semua Jenis</option>
                    <option value="REGULER">Reguler</option>
                    <option value="KERJASAMA">Kerja Sama</option>
                    <option value="PASCASARJANA">Pasca Sarjana</option>
                  </select>
                </div>
              </div>

              <div className="relative flex-1 md:max-w-[280px]">
                <i className="fa-solid fa-magnifying-glass absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-[13px]"></i>
                <input
                  type="text"
                  value={cari}
                  onChange={(e) => setCari(e.target.value)}
                  placeholder="Cari jenis kelas / jabatan"
                  className="w-full pl-9 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-[13.5px] font-medium focus:outline-none focus:border-[#1687F5] placeholder:text-slate-400"
                />
              </div>

              <button
                onClick={handleSinkron}
                disabled={sinkron}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-[14px] bg-white border border-slate-300 text-slate-700 hover:border-[#1687F5] hover:text-[#1687F5] transition-all shadow-sm active:scale-95 disabled:opacity-60"
              >
                <i className={`fa-solid fa-rotate ${sinkron ? 'fa-spin' : ''}`}></i>
                {sinkron ? 'Menarik dari Academia...' : 'Sinkronisasi Academia'}
              </button>

              <button 
                onClick={bukaTambah}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-[14px] bg-[#1687F5] hover:bg-blue-600 text-white transition-all shadow-sm active:scale-95"
              >
                <i className="fa-solid fa-plus"></i>
                Tambah Tarif Baru
              </button>
            </div>

            {hasilSinkron && (
              <div className="mb-4 rounded-xl border border-green-200 bg-green-50 text-green-700 text-[14px] font-medium px-4 py-3">
                <div className="font-bold">{hasilSinkron.message}</div>
                {hasilSinkron.rincianDilewati?.length > 0 && (
                  <div className="mt-2 text-slate-700">
                    <div className="font-bold">Baris yang dilewati ({hasilSinkron.dilewati}):</div>
                    <ul className="list-disc ml-5 text-[13px]">
                      {hasilSinkron.rincianDilewati.map((x, i) => (
                        <li key={i}>
                          <b>{x.alasan}</b> — kelas: {x.jenisKelas || '(kosong)'}, PT: {x.pt || '-'}, jabatan: {x.jabatan || '(kosong)'}, honor: {x.honor ?? '(kosong)'}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {hasilSinkron.ganda > 0 && (
                  <div className="mt-1 text-amber-700">
                    Perhatian: {hasilSinkron.ganda} kombinasi jenis kelas + jabatan memiliki lebih dari satu honor
                    (mis. {hasilSinkron.contohGanda.join('; ')}). Perhitungan akan menandainya "tarif ganda".
                  </div>
                )}
              </div>
            )}

            {pesanError && (
              <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3 flex items-center justify-between">
                <span>{pesanError}</span>
                <button onClick={muatData} className="font-bold underline">
                  Coba lagi
                </button>
              </div>
            )}

            {/* Container Tabel Tarif */}
            <div className="w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-max">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700">JENIS</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700">PT KERJASAMA</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700">JENIS KELAS</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700">JABATAN / GOLONGAN</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-right">HONOR (Rp)</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-center">TANGGAL EXPIRED</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-center">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="text-[14px] text-slate-700 font-medium divide-y divide-slate-100">
                    
                    {filteredTarifData.length === 0 ? (
                      <tr>
                        <td colSpan="7" className="px-6 py-10 text-center text-slate-400">
                          <i className="fa-regular fa-folder-open text-3xl mb-2"></i>
                          <p className="font-bold">{loading ? 'Memuat data...' : 'Tidak ada data tarif untuk filter ini.'}</p>
                        </td>
                      </tr>
                    ) : (
                      filteredTarifData.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4">
                            <span className={`inline-flex px-3 py-1 rounded border text-[11px] font-bold tracking-wide ${
                              item.jenis === 'KERJASAMA' 
                                ? 'border-blue-200 text-blue-700 bg-blue-50'
                                : item.jenis === 'PASCASARJANA'
                                ? 'border-purple-200 text-purple-700 bg-purple-50'
                                : 'border-slate-300 text-slate-600 bg-white'
                            }`}>
                              {JENIS_LABEL[item.jenis] || '-'}
                            </span>
                          </td>
                          <td className="px-6 py-4 font-bold text-slate-900">{item.ptKerjasama || '-'}</td>
                          <td className="px-6 py-4 text-slate-700">{item.jenisKelas}</td>
                          <td className="px-6 py-4 text-slate-600">{item.jabatan}</td>
                          <td className="px-6 py-4 text-right font-extrabold text-[#1687F5]">{rupiah(item.honor)}</td>
                          <td className="px-6 py-4 text-center text-slate-500">
                            {item.expired ? (
                              <>
                                <i className="fa-regular fa-calendar mr-2"></i>{item.expired}
                                {item.kedaluwarsa && (
                                  <span className="ml-2 px-2 py-0.5 rounded bg-red-50 text-red-500 text-[11px] font-bold">
                                    Kedaluwarsa
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-slate-400">Tanpa batas</span>
                            )}
                          </td>
                          <td className="px-6 py-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <button
                                onClick={() => bukaEdit(item)}
                                className="w-8 h-8 rounded-lg text-[#1687F5] hover:bg-blue-50 hover:text-blue-700 transition-all active:scale-95"
                              >
                                <i className="fa-solid fa-pen"></i>
                              </button>
                              <button 
                                onClick={() => handleDeleteTarif(item.id)}
                                className="w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-700 transition-all active:scale-95"
                              >
                                <i className="fa-solid fa-trash-can"></i>
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}

                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* TAB: TARIF NON-PENGAJARAN */}
        {activeTab === 'nonPengajaran' && <TarifNonPengajaran />}

        {/* TAB: DOKUMEN PERDIR (belum disambungkan ke database) */}
        {activeTab === 'perdir' && (
          <div className="animate-fadeIn">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-[18px] font-bold text-slate-800">Daftar Dokumen Hukum</h2>
              <button className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-bold text-[14px] bg-[#1687F5] hover:bg-blue-600 text-white transition-all shadow-sm active:scale-95">
                <i className="fa-solid fa-cloud-arrow-up"></i>
                Upload Perdir Baru
              </button>
            </div>

            <div className="w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-max">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700">NOMOR PERATURAN</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700">JUDUL DOKUMEN</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700">TANGGAL PENETAPAN</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700">FILE LAMPIRAN</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-center">STATUS</th>
                      <th className="px-6 py-4 text-[13px] font-bold text-slate-700 text-center">AKSI</th>
                    </tr>
                  </thead>
                  <tbody className="text-[14px] text-slate-700 font-medium divide-y divide-slate-100">
                    
                    <tr className="hover:bg-slate-50 transition-colors">
                      <td className="px-6 py-4 font-extrabold text-slate-900">SK-DIR/023/2026</td>
                      <td className="px-6 py-4 text-slate-600">Standar Tarif Honorarium<br />SKS TA 2026/2027</td>
                      <td className="px-6 py-4 text-slate-500">01 Agustus 2026</td>
                      <td className="px-6 py-4">
                        <a href="#" className="inline-flex items-center gap-2 text-[#1687F5] font-bold hover:underline">
                          <i className="fa-solid fa-file-pdf text-red-500"></i>
                          SK_Tarif_2026.pdf
                        </a>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex px-3 py-1 rounded-full border border-green-200 text-green-700 bg-green-50 text-[12px] font-bold">
                          Berlaku
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button className="w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-700 transition-all active:scale-95">
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      </td>
                    </tr>

                    <tr className="hover:bg-slate-50 transition-colors bg-slate-50/50">
                      <td className="px-6 py-4 font-extrabold text-slate-500">SK-DIR/023/2025</td>
                      <td className="px-6 py-4 text-slate-500">Standar Tarif Honorarium<br />SKS TA 2025/2026</td>
                      <td className="px-6 py-4 text-slate-500">01 Agustus 2025</td>
                      <td className="px-6 py-4">
                        <a href="#" className="inline-flex items-center gap-2 text-slate-500 font-bold hover:text-slate-800 hover:underline">
                          <i className="fa-solid fa-file-pdf text-slate-400"></i>
                          SK_Tarif_2025.pdf
                        </a>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className="inline-flex px-3 py-1 rounded-full border border-red-200 text-red-600 bg-red-50 text-[12px] font-bold">
                          Tidak Berlaku
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <button className="w-8 h-8 rounded-lg text-red-500 hover:bg-red-50 hover:text-red-700  transition-all active:scale-95">
                          <i className="fa-solid fa-trash-can"></i>
                        </button>
                      </td>
                    </tr>

                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* MODAL POP-UP TAMBAH TARIF BARU (Tanpa Jenis Kelas) */}
      {isModalTarifOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
            onClick={() => setIsModalTarifOpen(false)}
          ></div>
          
          <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-[560px] relative z-10 overflow-hidden flex flex-col animate-fadeIn">
            
            {/* Header Modal */}
            <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-white">
              <div>
                <h2 className="text-[20px] font-extrabold text-slate-800">{editId ? 'Edit Tarif SKS' : 'Tambah Tarif SKS Baru'}</h2>
                <p className="text-[14px] text-slate-500 font-medium mt-0.5">Isi rincian kategori dan besaran nominal honorarium.</p>
              </div>
              <button 
                onClick={() => setIsModalTarifOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-50 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors"
              >
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            {/* Form Input */}
            <form onSubmit={handleSaveTarif} className="p-8 space-y-5 max-h-[78vh] overflow-y-auto">
              {editId && (
                <div className="rounded-xl border border-blue-100 bg-blue-50 text-blue-700 text-[13px] font-medium px-4 py-3">
                  Yang dapat diubah hanya honor dan tanggal expired. Untuk mengganti jenis kelas atau jabatan, hapus lalu tambah tarif baru.
                </div>
              )}

              {(pesanForm || Object.keys(errors).length > 0) && (
                <div className="rounded-xl border border-red-200 bg-red-50 text-red-600 text-[13px] font-medium px-4 py-3">
                  {pesanForm && <div className="font-bold">{pesanForm}</div>}
                  {Object.entries(errors).filter(([, v]) => (Array.isArray(v) ? v[0] : v) !== pesanForm).map(([k, v]) => (
                    <div key={k}>{Array.isArray(v) ? v[0] : v}</div>
                  ))}
                </div>
              )}

              {/* Jenis */}
              <div>
                <label className="block text-[13px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Jenis Perkuliahan
                </label>
                <select 
                  value={formTarif.jenis}
                  disabled={!!editId}
                  onChange={(e) => setFormTarif({...formTarif, jenis: e.target.value})}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 font-semibold text-slate-800 focus:outline-none focus:border-[#1687F5] focus:bg-white transition-colors text-[14px] disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer"
                >
                  <option value="">(tidak diisi)</option>
                  <option value="REGULER">REGULER</option>
                  <option value="KERJASAMA">KERJA SAMA</option>
                  <option value="PASCASARJANA">PASCASARJANA</option>
                </select>
              </div>

              {/* PT Kerjasama & kode di SISTER */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-[13px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    PT Kerjasama
                  </label>
                  <input
                    type="text"
                    list="opsi-pt"
                    value={formTarif.ptKerjasama}
                  disabled={!!editId}
                    onChange={(e) => setFormTarif({...formTarif, ptKerjasama: e.target.value})}
                    placeholder="Kosongkan untuk reguler"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 font-semibold text-slate-800 focus:outline-none focus:border-[#1687F5] focus:bg-white transition-colors text-[14px] disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                  <datalist id="opsi-pt">
                    {opsi.ptKerjasama.map((v) => (
                      <option key={v} value={v} />
                    ))}
                  </datalist>
                </div>
                <div>
                  <label className="block text-[13px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Kode Kelas
                  </label>
                  <input
                    type="text"
                    value={formTarif.kodeKerjasama}
                  disabled={!!editId}
                    onChange={(e) => setFormTarif({...formTarif, kodeKerjasama: e.target.value})}
                    placeholder="CIT, BDK"
                    maxLength={10}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 font-semibold text-slate-800 focus:outline-none focus:border-[#1687F5] focus:bg-white transition-colors text-[14px] disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                </div>
              </div>

              {/* Jenis Kelas: kunci pencocokan dengan kelas di BKD */}
              <div>
                <label className="block text-[13px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Jenis Kelas
                </label>
                <input
                  type="text"
                  list="opsi-jenis-kelas"
                  value={formTarif.jenisKelas}
                  disabled={!!editId}
                  onChange={(e) => setFormTarif({...formTarif, jenisKelas: e.target.value})}
                  placeholder="Reguler, CCIT, atau Teknik Informatika - CCIT"
                  required
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 font-semibold text-slate-800 focus:outline-none focus:border-[#1687F5] focus:bg-white transition-colors text-[14px] disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
                <datalist id="opsi-jenis-kelas">
                  {opsi.jenisKelas.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
                <p className={`text-[12px] text-slate-500 mt-1.5 ${editId ? 'hidden' : ''}`}>
                  Harus sama dengan jenis kelas yang dibaca dari BKD (program studi + CCIT/MSU), karena dipakai untuk mencocokkan tarif.
                </p>
              </div>

              {/* Jabatan / Golongan */}
              <div>
                <label className="block text-[13px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                  Jabatan / Golongan Dosen
                </label>
                <input
                  type="text"
                  list="opsi-jabatan"
                  value={formTarif.jabatan}
                  disabled={!!editId}
                  onChange={(e) => setFormTarif({...formTarif, jabatan: e.target.value})}
                  placeholder="Lektor  atau  Lektor III/c-Penata"
                  required
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 font-semibold text-slate-800 focus:outline-none focus:border-[#1687F5] focus:bg-white transition-colors text-[14px] disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                />
                <datalist id="opsi-jabatan">
                  {opsi.jabatan.map((v) => (
                    <option key={v} value={v} />
                  ))}
                </datalist>
                <p className={`text-[12px] text-slate-500 mt-1.5 ${editId ? 'hidden' : ''}`}>
                  Tulis jabatan saja (mis. Lektor) bila tarif sama untuk semua golongan. Tulis lengkap bila beda per golongan.
                </p>
              </div>

              {/* Honor & Expired Date */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[13px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Honor per SKS (Rp)
                  </label>
                  <input 
                    type="number" 
                    min="0"
                    placeholder="Contoh: 250000"
                    value={formTarif.honor}
                    onChange={(e) => setFormTarif({...formTarif, honor: e.target.value})}
                    required
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 font-semibold text-slate-800 focus:outline-none focus:border-[#1687F5] focus:bg-white transition-colors text-[14px] disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-bold text-slate-700 uppercase tracking-wider mb-2">
                    Tanggal Expired <span className="normal-case font-medium text-slate-400">(opsional)</span>
                  </label>
                  <input 
                    type="date" 
                    value={formTarif.tanggalExpired}
                    onChange={(e) => setFormTarif({...formTarif, tanggalExpired: e.target.value})}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl px-4 py-3 font-semibold text-slate-800 focus:outline-none focus:border-[#1687F5] focus:bg-white transition-colors cursor-pointer text-[14px]"
                  />
                </div>
              </div>

              {/* Footer Modal */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button 
                  type="button"
                  onClick={() => setIsModalTarifOpen(false)}
                  className="px-6 py-3 rounded-xl font-bold text-[14px] text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 rounded-xl font-bold text-[14px] bg-[#1687F5] hover:bg-blue-600 disabled:opacity-60 text-white transition-all shadow-md active:scale-95"
                >
                  {saving ? 'Menyimpan...' : editId ? 'Simpan Perubahan' : 'Simpan Tarif'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
}