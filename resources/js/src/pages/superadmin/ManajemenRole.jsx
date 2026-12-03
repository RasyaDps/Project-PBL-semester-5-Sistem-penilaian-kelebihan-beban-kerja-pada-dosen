import { useState, useRef, useEffect } from 'react';
import { pegawaiApi } from '../../pegawaiApi';
import TarikPegawaiAcademia from './TarikPegawaiAcademia';

// =========================================
// KOMPONEN DROPDOWN DENGAN FITUR SEARCH
// =========================================
function SearchableDropdown({ label, placeholder, options, value, onChange, required = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const dropdownRef = useRef(null);

  // Tutup dropdown saat klik di luar area
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filteredOptions = options.filter((opt) =>
    opt.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelect = (option) => {
    onChange(option);
    setIsOpen(false);
    setSearchTerm('');
  };

  const handleClear = (e) => {
    e.stopPropagation();
    onChange('');
    setSearchTerm('');
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <label className="block text-[14px] font-bold text-slate-900 mb-2">
        {label} {required && <span className="text-red-500">*</span>}
      </label>

      {/* Trigger Box */}
      <div
        onClick={() => setIsOpen((prev) => !prev)}
        className={`w-full bg-white border rounded-xl px-4 py-3 text-[14px] flex items-center justify-between cursor-pointer transition-all ${
          isOpen
            ? 'border-[#1687F5] ring-2 ring-blue-500/10'
            : 'border-slate-300 hover:border-slate-400'
        }`}
      >
        <span className={`truncate pr-2 font-medium ${value ? 'text-slate-800' : 'text-slate-400'}`}>
          {value || placeholder}
        </span>

        <div className="flex items-center gap-2 shrink-0 text-slate-400">
          {value && (
            <button
              type="button"
              onClick={handleClear}
              title="Hapus pilihan"
              className="hover:text-red-500 transition-colors px-1"
            >
              <i className="fa-solid fa-xmark text-[12px]"></i>
            </button>
          )}
          <i className={`fa-solid fa-chevron-down text-[12px] transition-transform duration-200 ${isOpen ? 'rotate-180 text-[#1687F5]' : ''}`}></i>
        </div>
      </div>

      {/* Menu Dropdown + Input Search */}
      {isOpen && (
        <div className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden">
          <div className="p-2.5 border-b border-slate-100 bg-slate-50/70">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <i className="fa-solid fa-magnifying-glass text-slate-400 text-[12px]"></i>
              </div>
              <input
                type="text"
                autoFocus
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Cari ${label.toLowerCase()}...`}
                className="w-full pl-8 pr-3 py-2 bg-white border border-slate-200 rounded-lg text-[13px] text-slate-800 focus:outline-none focus:border-[#1687F5] placeholder:text-slate-400 font-medium"
              />
            </div>
          </div>

          <ul className="max-h-52 overflow-y-auto py-1 divide-y divide-slate-50">
            {filteredOptions.length === 0 ? (
              <li className="px-4 py-3 text-[13px] text-slate-400 text-center font-medium">
                Data tidak ditemukan
              </li>
            ) : (
              filteredOptions.map((option, idx) => {
                const isSelected = value === option;
                return (
                  <li
                    key={idx}
                    onClick={() => handleSelect(option)}
                    className={`px-4 py-2.5 text-[13px] cursor-pointer flex items-center justify-between transition-colors ${
                      isSelected
                        ? 'bg-blue-50 text-[#1687F5] font-bold'
                        : 'text-slate-700 font-medium hover:bg-slate-50'
                    }`}
                  >
                    <span>{option}</span>
                    {isSelected && <i className="fa-solid fa-check text-[12px] text-[#1687F5]"></i>}
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

// =========================================
// KONSTANTA & HELPER
// =========================================
const KELOMPOK_OPTIONS = ['DS', 'DT-1', 'DT-2', 'DT-3'];
const JABFUNG_PREFIX = ['Lektor Kepala', 'Asisten Ahli', 'Guru Besar', 'Staff Pengajar', 'Lektor'];
const POLA_PARTIME = /ppnpn|non asn|nonasn|honorer|kontrak|paruh|tidak tetap|luar biasa|part\s?time/;
const POLA_TETAP = /\bpns\b|\bcpns\b|\bpppk\b|pegawai negeri sipil|perjanjian kerja/;

const ROLE_INFO = {
  Dosen: { ikon: 'fa-person-chalkboard', ket: 'Mengelola kegiatan akademik' },
  Keuangan: { ikon: 'fa-wallet', ket: 'Mengelola Keuangan Honor' },
  Pimpinan: { ikon: 'fa-user-tie', ket: 'Memantau data' },
  'Super Admin': { ikon: 'fa-user-shield', ket: 'Akses penuh sistem' },
  'Admin Input': { ikon: 'fa-keyboard', ket: 'Menginput data' },
};

// "Lektor Kepala IV/a-Pembina" -> { jabatanFungsional: 'Lektor Kepala', golongan: 'IV/a-Pembina' }
// "Lektor —" -> golongan kosong (tarif dicocokkan hanya dengan jabatan fungsional)
function pecahJafung(label) {
  const teks = (label || '').trim();
  if (!teks) return { jabatanFungsional: '', golongan: '' };
  const prefix = JABFUNG_PREFIX.find((p) => teks === p || teks.startsWith(p + ' '));
  if (!prefix) return { jabatanFungsional: teks, golongan: '' };
  let sisa = teks.slice(prefix.length).trim();
  if (['—', '-', '---'].includes(sisa)) sisa = '';
  return { jabatanFungsional: prefix, golongan: sisa };
}

// Tebakan jenis dosen dari status pegawai SISTER (pola sama dengan di backend)
function tipeDariStatus(status) {
  const s = (status || '').toLowerCase().trim();
  if (!s) return '';
  if (POLA_PARTIME.test(s)) return 'partime';
  if (POLA_TETAP.test(s)) return 'tetap';
  return '';
}

const FORM_KOSONG = {
  nama: '',
  nip: '',
  nidn: '',
  idSdm: '',
  nuptk: '',
  statusPegawai: '',
  jenisSdm: '',
  tipe: '',
  prodi: '',
  jafung: '',
  jabatanFungsional: '',
  golongan: '',
  tugasTambahan: '',
  tugasMulai: '',
  tugasSelesai: '',
  kelompok: '',
  kelompokUsulan: '',
  password: '',
  roles: [],
  status: 'Aktif',
};

// =========================================
// KOMPONEN UTAMA MANAJEMEN ROLE
// =========================================
export default function ManajemenRole() {
  // Daftar Opsi Dropdown
  const prodiOptions = [
    "Teknik Informatika",
    "Teknik Multimedia dan Jaringan",
    "Teknik Komputer dan Jaringan",
    "Teknik Multimedia Digital",
    " Instrumentasi dan Kontrol Industri",
    "Administrasi Bisnis"
  ];

  const jafungOptions = [
    "Lektor —",
    "Asisten Ahli —",
    "Lektor Kepala —",
    "Guru Besar —",
    "Lektor III/d-Penata Tingkat I",
    "Lektor Kepala IV/a-Pembina",
    "Lektor III/c-Penata",
    "Asisten Ahli III/b-Penata Muda Tingkat I",
    "Lektor Kepala IV/b-Pembina Tingkat I",
    "Lektor Kepala IV/c-Pembina Utama Muda",
    "Guru Besar IV/d-Pembina Utama Madya",
    "Lektor Kepala III/d-Penata Tingkat I",
    "Asisten Ahli X-PPPK",
    "Guru Besar IV/e-Pembina Utama",
    "Guru Besar IV/c-Pembina Utama Muda",
    "Lektor IV/a-Pembina",
    "Guru Besar IV/b-Pembina Tingkat I",
    "Lektor III/b-Penata Muda Tingkat I",
    "Lektor Kepala IV/d-Pembina Utama Madya",
    "Asisten Ahli III/c-Penata",
    "Asisten Ahli III/a-Penata Muda",
    "Lektor Kepala III/b-Penata Muda Tingkat I",
    "Asisten Ahli IV/e-Pembina Utama",
    "Asisten Ahli IV/b-Pembina Tingkat I",
    "Staff Pengajar III/b-Penata Muda Tingkat I",
    "Lektor Kepala III/a-Penata Muda",
    "Asisten Ahli IV/a-Pembina",
    "Lektor XI-PPPK",
    "Asisten Ahli II/a-Pengatur Muda"
  ];

  const tugasTambahanOptions = [
    "Kepala Unit Kerja",
    "Kaprodi",
    "Ketua Jurusan",
    "Kepala Laboratorium",
    "Lainnya",
    "Sekretaris Lembaga",
    "Kepala UPT",
    "Ketua Badan",
    "Sekretaris Departemen",
    "Sekretaris Bagian",
    "Sekretaris Prodi",
    "Pembantu Direktur IV",
    "Wakil Ketua",
    "Ketua Bagian",
    "Wakil Direktur Politeknik",
    "Ketua Lembaga",
    "Ketua Departemen",
    "Pembantu Direktur I",
    "Wakil Rektor III",
    "Direktur Politeknik",
    "Pembantu Direktur II",
    "Wakil Ketua Jurusan"
  ];

  const [users, setUsers] = useState([]);
  const [roleList, setRoleList] = useState(['Dosen', 'Keuangan', 'Pimpinan']);
  const [loading, setLoading] = useState(true);
  const [pesanError, setPesanError] = useState('');

  const muatData = async () => {
    setLoading(true);
    setPesanError('');
    try {
      setUsers(await pegawaiApi.daftar());
    } catch (e) {
      setPesanError(e.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    muatData();
    pegawaiApi.role().then(setRoleList).catch(() => {});
  }, []);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterHomebase, setFilterHomebase] = useState('');
  const [halaman, setHalaman] = useState(1);
  const PER_HALAMAN = 10;
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editData, setEditData] = useState(null);

  // State khusus untuk form modal
  const [formData, setFormData] = useState(FORM_KOSONG);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState({});
  const [pesanForm, setPesanForm] = useState('');
  const [sisterHasil, setSisterHasil] = useState(null); // null = belum dicari
  const [sisterLoading, setSisterLoading] = useState(false);
  const [sisterError, setSisterError] = useState('');

  const resetBantuan = () => {
    setErrors({});
    setPesanForm('');
    setSisterHasil(null);
    setSisterError('');
  };

  // --- FUNGSI AKSI ---
  const handleOpenAdd = () => {
    setEditData(null);
    setFormData(FORM_KOSONG);
    resetBantuan();
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user) => {
    setEditData(user);
    setFormData({
      ...FORM_KOSONG,
      nama: user.nama || '',
      nip: user.nip || '',
      nidn: user.nidn || '',
      idSdm: user.idSdm || '',
      nuptk: user.nuptk || '',
      statusPegawai: user.statusPegawai || '',
      jenisSdm: user.jenisSdm || '',
      tipe: user.tipe || '',
      prodi: user.prodi || '',
      jafung: user.jafung || '',
      jabatanFungsional: user.jabatanFungsional || '',
      golongan: user.golongan || '',
      tugasTambahan: user.tugasTambahan || '',
      tugasMulai: user.tugasMulai || '',
      tugasSelesai: user.tugasSelesai || '',
      kelompok: user.kelompok || '',
      roles: [...(user.roles || [])],
      status: user.status === 'Tanpa akun' ? 'Aktif' : user.status,
    });
    resetBantuan();
    setIsModalOpen(true);
  };

  const handleDelete = async (nip, nama) => {
    if (!window.confirm(`Apakah Anda yakin ingin menghapus akun ${nama}?`)) return;
    try {
      await pegawaiApi.hapus(nip);
      await muatData();
    } catch (e) {
      setPesanError(e.message);
    }
  };

  // Tarik profil dosen dari SISTER memakai nama dan/atau NIP yang sudah diketik
  const tarikDariSister = async () => {
    setSisterError('');
    setSisterHasil(null);
    if (!formData.nama.trim() && !formData.nip.trim()) {
      setSisterError('Isi nama atau NIP terlebih dahulu.');
      return;
    }
    setSisterLoading(true);
    try {
      const hasil = await pegawaiApi.cariSister({ nama: formData.nama, nip: formData.nip });
      if (hasil.length === 1 && !hasil[0].sudah_terdaftar) {
        pilihSister(hasil[0]);
      } else {
        setSisterHasil(hasil);
      }
    } catch (e) {
      setSisterError(e.message);
    } finally {
      setSisterLoading(false);
    }
  };

  const pilihSister = (d) => {
    setFormData((prev) => ({
      ...prev,
      nama: d.nama || prev.nama,
      nip: d.nip || prev.nip,
      nidn: d.nidn || '',
      idSdm: d.id_sdm || '',
      nuptk: d.nuptk || '',
      statusPegawai: d.status_pegawai || '',
      jenisSdm: d.jenis_sdm || '',
      tipe: tipeDariStatus(d.status_pegawai),
      jafung: d.jafung_label || '',
      jabatanFungsional: d.jabatan_fungsional || '',
      golongan: d.golongan || '',
      tugasTambahan: d.tugas_tambahan || '',
      tugasMulai: d.tugas_mulai || '',
      tugasSelesai: d.tugas_selesai || '',
      kelompok: d.kelompok_usulan || '',
      kelompokUsulan: d.kelompok_usulan || '',
    }));
    setSisterHasil(null);
  };

  const toggleRole = (role) => {
    setFormData((prev) => {
      const hasRole = prev.roles.includes(role);
      if (hasRole) {
        return { ...prev, roles: prev.roles.filter((r) => r !== role) };
      } else {
        return { ...prev, roles: [...prev.roles, role] };
      }
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setErrors({});
    setPesanForm('');
    setSaving(true);

    const payload = {
      nama: formData.nama,
      nip: formData.nip,
      nidn: formData.nidn,
      id_sdm: formData.idSdm,
      nuptk: formData.nuptk,
      status_pegawai: formData.statusPegawai,
      jenis_sdm: formData.jenisSdm,
      tipe: formData.tipe,
      prodi: formData.prodi,
      jabatan_fungsional: formData.jabatanFungsional,
      golongan: formData.golongan,
      tugas_tambahan: formData.tugasTambahan,
      tugas_mulai: formData.tugasMulai,
      tugas_selesai: formData.tugasSelesai,
      kelompok: formData.kelompok,
      password: formData.password,
      status: formData.status,
      roles: formData.roles,
    };

    try {
      const res = editData
        ? await pegawaiApi.ubah(editData.nip, payload)
        : await pegawaiApi.tambah(payload);
      await muatData();
      setIsModalOpen(false);
      alert(res.message);
    } catch (err) {
      setErrors(err.errors || {});
      setPesanForm(err.message);
    } finally {
      setSaving(false);
    }
  };

  // Filter pencarian
  const filteredUsers = users.filter(
    (user) =>
      user.nama.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.nip.includes(searchQuery) ||
      (user.nidn && user.nidn.includes(searchQuery))
  ).filter(
    (user) => !filterHomebase || (user.prodi || '').toLowerCase().includes(filterHomebase.toLowerCase())
  );

  // Pagination
  const totalHalaman = Math.max(1, Math.ceil(filteredUsers.length / PER_HALAMAN));
  const halamanAktif = Math.min(halaman, totalHalaman);
  const mulaiIdx = (halamanAktif - 1) * PER_HALAMAN;
  const usersHalaman = filteredUsers.slice(mulaiIdx, mulaiIdx + PER_HALAMAN);
  const nomorHalaman = (() => {
    const a = Math.max(1, Math.min(halamanAktif - 2, totalHalaman - 4));
    const b = Math.min(totalHalaman, a + 4);
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  })();

  // Render Badge Role
  const renderRoleBadge = (role, index) => {
    if (role === "Dosen")
      return (
        <span
          key={index}
          className="px-3 py-1 border border-slate-300 rounded-md bg-white text-slate-700 text-[12px] font-bold shadow-sm"
        >
          Dosen
        </span>
      );
    if (role === "Pimpinan")
      return (
        <span
          key={index}
          className="px-3 py-1 rounded-md bg-pink-100 text-pink-600 text-[12px] font-bold"
        >
          Pimpinan
        </span>
      );
    if (role === "Keuangan")
      return (
        <span
          key={index}
          className="px-3 py-1 rounded-md bg-indigo-100 text-indigo-600 text-[12px] font-bold"
        >
          Keuangan
        </span>
      );
    return (
      <span
        key={index}
        className="px-3 py-1 rounded-md bg-slate-100 text-slate-600 text-[12px] font-bold"
      >
        {role}
      </span>
    );
  };

  const selesaiLewat = formData.tugasSelesai && new Date(formData.tugasSelesai) < new Date();

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8 relative">
      <div className="w-full">
        {/* Header & Tombol Tambah Akun */}
        <div className="flex justify-between items-start mb-8">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Manajemen Pengguna</h1>
            <p className="text-[16px] text-slate-600 font-medium">
              Tambahkan, ubah, atau nonaktifkan hak akses (role) pengguna sistem.
            </p>
          </div>
          <div className="flex items-center gap-3">
          <TarikPegawaiAcademia onSelesai={muatData} />
          <button
            onClick={handleOpenAdd}
            className="bg-[#1687F5] hover:bg-blue-600 text-white px-5 py-2.5 rounded-lg font-bold text-[14px] flex items-center gap-2 shadow-sm transition-all active:scale-95"
          >
            <i className="fa-solid fa-user-plus"></i>
            Tambah Akun
          </button>
          </div>
        </div>

        {pesanError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3 flex items-center justify-between">
            <span>{pesanError}</span>
            <button onClick={muatData} className="font-bold underline">
              Coba lagi
            </button>
          </div>
        )}

        {/* Container Utama Tabel */}
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
          {/* Header Tabel (Daftar Pengguna & Search) */}
          <div className="flex justify-between items-center p-6 border-b border-slate-200">
            <div className="flex items-center gap-4">
              <h2 className="text-[18px] font-bold text-slate-800">Daftar Pengguna</h2>
              <span className="text-slate-400 font-medium text-[14px]">{filteredUsers.length} akun</span>
            </div>

            <div className="flex items-end gap-3">
            <div className="w-[260px]">
              <SearchableDropdown
                label="Home Base"
                placeholder="Semua Home Base"
                options={prodiOptions}
                value={filterHomebase}
                onChange={(val) => { setFilterHomebase(val); setHalaman(1); }}
              />
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                <i className="fa-solid fa-magnifying-glass text-slate-400 text-[14px]"></i>
              </div>
              <input
                type="text"
                placeholder="Cari nama, NIP, atau NIDN"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setHalaman(1); }}
                className="pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-[14px] w-[260px] focus:outline-none focus:border-[#1687F5] transition-colors font-medium placeholder:text-slate-400"
              />
            </div>
            </div>
          </div>

          {/* Tabel Data Pengguna */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#F8FAFC] border-b border-slate-200">
                <tr>
                  <th className="px-8 py-4 text-[14px] font-bold text-slate-700 w-[60px]">No</th>
                  <th className="px-8 py-4 text-[14px] font-bold text-slate-700">Informasi Pengguna</th>
                  <th className="px-8 py-4 text-[14px] font-bold text-slate-700">Jabatan & Prodi</th>
                  <th className="px-8 py-4 text-[14px] font-bold text-slate-700">Role Akses</th>
                  <th className="px-8 py-4 text-[14px] font-bold text-slate-700">Terakhir Login</th>
                  <th className="px-8 py-4 text-[14px] font-bold text-slate-700 text-center">Status Akun</th>
                  <th className="px-8 py-4 text-[14px] font-bold text-slate-700 text-center">Aksi</th>
                </tr>
              </thead>
              <tbody className="text-[14px] text-slate-700 font-medium">
                {filteredUsers.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-8 py-10 text-center text-slate-400 font-bold">
                      {loading ? 'Memuat data...' : 'Tidak ada data pengguna.'}
                    </td>
                  </tr>
                ) : (
                  usersHalaman.map((user, index) => (
                    <tr key={user.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                      <td className="px-8 py-5 font-bold text-slate-900">{mulaiIdx + index + 1}</td>
                      <td className="px-8 py-5">
                        <div className="font-bold text-black mb-1">{user.nama}</div>
                        <div className="text-[12px] text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span>NIP. {user.nip}</span>
                          {user.nidn && (
                            <>
                              <span className="text-slate-300">|</span>
                              <span>NIDN. {user.nidn}</span>
                            </>
                          )}
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="font-bold text-slate-800 text-[13px]">{user.prodi || '-'}</div>
                        <div className="text-[12px] text-slate-500 mt-0.5">
                          {user.jafung || '-'}
                          {user.tugasTambahan && (
                            <span
                              className={`ml-1.5 px-2 py-0.5 rounded font-bold text-[11px] ${
                                user.tugasMasihBerjalan
                                  ? 'bg-blue-50 text-[#1687F5]'
                                  : 'bg-slate-100 text-slate-500'
                              }`}
                              title={user.tugasMasihBerjalan ? 'Tugas masih berjalan' : 'Tugas sudah selesai'}
                            >
                              {user.tugasTambahan}
                              {!user.tugasMasihBerjalan && ' (selesai)'}
                            </span>
                          )}
                          {user.kelompok && (
                            <span className="ml-1.5 px-2 py-0.5 rounded bg-amber-50 text-amber-600 font-bold text-[11px]">
                              {user.kelompok}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-8 py-5">
                        <div className="flex flex-wrap gap-2">
                          {user.roles.map((role, rIndex) => renderRoleBadge(role, rIndex))}
                        </div>
                      </td>
                      <td className="px-8 py-5 text-slate-600">{user.lastLogin}</td>
                      <td className="px-8 py-5 text-center">
                        {user.status === "Aktif" ? (
                          <span className="inline-flex px-3 py-1 rounded-full border border-green-200 bg-green-50 text-green-600 text-[12px] font-bold">
                            Aktif
                          </span>
                        ) : user.status === "Tanpa akun" ? (
                          <span className="inline-flex px-3 py-1 rounded-full border border-slate-200 bg-slate-50 text-slate-500 text-[12px] font-bold">
                            Tanpa akun
                          </span>
                        ) : (
                          <span className="inline-flex px-3 py-1 rounded-full border border-red-200 bg-red-50 text-red-500 text-[12px] font-bold">
                            {user.status}
                          </span>
                        )}
                      </td>
                      <td className="px-8 py-5 text-center">
                        <div className="flex justify-center gap-2">
                          <button
                            onClick={() => handleOpenEdit(user)}
                            className="w-8 h-8 rounded-lg text-[#1687F5] bg-blue-50 hover:bg-blue-100 transition-colors flex items-center justify-center"
                          >
                            <i className="fa-solid fa-pen text-[13px]"></i>
                          </button>
                          <button
                            onClick={() => handleDelete(user.nip, user.nama)}
                            className="w-8 h-8 rounded-lg text-red-500 bg-red-50 hover:bg-red-100 transition-colors flex items-center justify-center"
                          >
                            <i className="fa-solid fa-trash-can text-[13px]"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {filteredUsers.length > 0 && (
            <div className="flex items-center justify-between px-8 py-4 border-t border-slate-200 text-[13px] text-slate-600 font-medium">
              <span>
                Menampilkan {mulaiIdx + 1}–{Math.min(mulaiIdx + PER_HALAMAN, filteredUsers.length)} dari {filteredUsers.length} akun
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

      {/* =========================================
          MODAL TAMBAH / EDIT PENGGUNA
      ========================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
            onClick={() => setIsModalOpen(false)}
          ></div>

          <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-[760px] relative z-10 overflow-hidden animate-fadeIn flex flex-col max-h-[90vh]">
            {/* Header Modal */}
            <div className="px-8 py-6 flex justify-between items-start border-b border-slate-100 shrink-0">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-2xl bg-[#1687F5] text-white flex items-center justify-center text-[20px] shadow-md shadow-blue-500/20">
                  <i className={`fa-solid ${editData ? 'fa-user-pen' : 'fa-user-plus'}`}></i>
                </div>
                <div>
                  <h2 className="text-[20px] font-extrabold text-slate-900">
                    {editData ? "Edit Pengguna" : "Tambah Pengguna Baru"}
                  </h2>
                  <p className="text-[13px] text-slate-500 font-medium mt-0.5">
                    Lengkapi informasi untuk mendaftarkan atau memperbarui akun.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-9 h-9 rounded-full border border-slate-200 flex items-center justify-center bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition-colors"
              >
                <i className="fa-solid fa-xmark text-[15px]"></i>
              </button>
            </div>

            {/* Form Content */}
            <form onSubmit={handleSave} className="p-8 overflow-y-auto flex flex-col gap-5">
              {(pesanForm || Object.keys(errors).length > 0) && (
                <div className="rounded-xl border border-red-200 bg-red-50 text-red-600 text-[13px] font-medium px-4 py-3">
                  {pesanForm && <div className="font-bold">{pesanForm}</div>}
                  {Object.entries(errors).map(([k, v]) => (
                    <div key={k}>{Array.isArray(v) ? v[0] : v}</div>
                  ))}
                </div>
              )}

              {/* Nama Lengkap */}
              <div>
                <label className="block text-[14px] font-bold text-slate-900 mb-2">Nama Lengkap</label>
                <input
                  type="text"
                  value={formData.nama}
                  onChange={(e) => setFormData({ ...formData, nama: e.target.value })}
                  placeholder="Masukan nama lengkap beserta gelar"
                  required
                  className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-[14px] text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all placeholder:text-slate-400 font-medium"
                />
              </div>

              {/* NIP & NIDN */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-[14px] font-bold text-slate-900 mb-2">NIP</label>
                  <input
                    type="text"
                    value={formData.nip}
                    onChange={(e) => setFormData({ ...formData, nip: e.target.value })}
                    placeholder="Masukan NIP"
                    required
                    readOnly={!!editData}
                    className={`w-full border border-slate-300 rounded-xl px-4 py-3 text-[14px] text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all placeholder:text-slate-400 font-medium ${
                      editData ? 'bg-slate-100 cursor-not-allowed' : 'bg-white'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[14px] font-bold text-slate-900 mb-2">NIDN</label>
                  <input
                    type="text"
                    value={formData.nidn}
                    onChange={(e) => setFormData({ ...formData, nidn: e.target.value })}
                    placeholder="Masukan NIDN"
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-[14px] text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all placeholder:text-slate-400 font-medium"
                  />
                </div>
              </div>

              {/* Tarik data dosen dari SISTER (kunci: nama dan/atau NIP) */}
              {!editData && (
                <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <p className="text-[13px] text-slate-600 font-medium">
                      Isi nama dan/atau NIP di atas, lalu tarik data dosen dari SISTER.
                    </p>
                    <button
                      type="button"
                      onClick={tarikDariSister}
                      disabled={sisterLoading}
                      className="shrink-0 px-4 py-2 bg-[#1687F5] hover:bg-blue-600 disabled:opacity-60 text-white font-bold rounded-lg text-[13px] flex items-center gap-2 transition-all"
                    >
                      <i className={`fa-solid ${sisterLoading ? 'fa-spinner fa-spin' : 'fa-cloud-arrow-down'}`}></i>
                      Tarik dari SISTER
                    </button>
                  </div>
                  {sisterError && <p className="mt-2 text-[12px] text-red-500 font-bold">{sisterError}</p>}
                  {sisterHasil && sisterHasil.length === 0 && (
                    <p className="mt-2 text-[12px] text-slate-500 font-medium">Dosen tidak ditemukan di SISTER.</p>
                  )}
                  {sisterHasil && sisterHasil.length > 0 && (
                    <ul className="mt-3 divide-y divide-slate-100 bg-white border border-slate-200 rounded-lg overflow-hidden">
                      {sisterHasil.map((d, i) => (
                        <li key={i}>
                          <button
                            type="button"
                            disabled={d.sudah_terdaftar}
                            onClick={() => pilihSister(d)}
                            className="w-full text-left px-4 py-2.5 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <div className="text-[13px] font-bold text-slate-800">{d.nama}</div>
                            <div className="text-[12px] text-slate-500">
                              NIP. {d.nip || '-'} · {d.status_pegawai || '-'}
                              {d.sudah_terdaftar && ' · sudah terdaftar'}
                            </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}

              {/* Program Studi & Jafung/Pangkat (Searchable Dropdown) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <SearchableDropdown
                  label="Program Studi"
                  placeholder="Pilih Program Studi"
                  options={prodiOptions}
                  value={formData.prodi}
                  onChange={(val) => setFormData({ ...formData, prodi: val })}
                />

                <SearchableDropdown
                  label="Jafung / Pangkat"
                  placeholder="Pilih Jafung / Pangkat"
                  options={
                    !formData.jafung || jafungOptions.includes(formData.jafung)
                      ? jafungOptions
                      : [formData.jafung, ...jafungOptions]
                  }
                  value={formData.jafung}
                  onChange={(val) => setFormData({ ...formData, jafung: val, ...pecahJafung(val) })}
                />
              </div>

              {/* Tugas Tambahan (Searchable Dropdown) & Password */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <SearchableDropdown
                  label="Tugas Tambahan"
                  placeholder="Pilih Tugas Tambahan"
                  options={
                    !formData.tugasTambahan || tugasTambahanOptions.includes(formData.tugasTambahan)
                      ? tugasTambahanOptions
                      : [formData.tugasTambahan, ...tugasTambahanOptions]
                  }
                  value={formData.tugasTambahan}
                  onChange={(val) => setFormData({ ...formData, tugasTambahan: val })}
                />

                <div>
                  <label className="block text-[14px] font-bold text-slate-900 mb-2">Password</label>
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    minLength={8}
                    placeholder={editData ? "Kosongkan jika tidak diubah" : "Kosongkan = tanpa password (login SSO)"}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-[14px] text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all placeholder:text-slate-400 font-medium"
                  />
                </div>
              </div>

              {/* Kelompok Dosen & periode tugas tambahan */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                <div>
                  <label className="block text-[14px] font-bold text-slate-900 mb-2">Kelompok Dosen</label>
                  <select
                    value={formData.kelompok}
                    onChange={(e) => setFormData({ ...formData, kelompok: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-[14px] font-medium text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all cursor-pointer"
                  >
                    <option value="">Belum ditentukan</option>
                    {KELOMPOK_OPTIONS.map((k) => (
                      <option key={k} value={k}>
                        {k}
                      </option>
                    ))}
                  </select>
                  {formData.kelompokUsulan && (
                    <p className="text-[11px] text-slate-500 mt-1">Usulan sistem: {formData.kelompokUsulan}</p>
                  )}
                </div>
                <div>
                  <label className="block text-[14px] font-bold text-slate-900 mb-2">Tugas Mulai</label>
                  <input
                    type="date"
                    value={formData.tugasMulai || ''}
                    onChange={(e) => setFormData({ ...formData, tugasMulai: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-[14px] text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all font-medium"
                  />
                </div>
                <div>
                  <label className="block text-[14px] font-bold text-slate-900 mb-2">Tugas Selesai</label>
                  <input
                    type="date"
                    value={formData.tugasSelesai || ''}
                    onChange={(e) => setFormData({ ...formData, tugasSelesai: e.target.value })}
                    className="w-full bg-white border border-slate-300 rounded-xl px-4 py-3 text-[14px] text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all font-medium"
                  />
                  {formData.tugasTambahan && selesaiLewat && (
                    <p className="text-[11px] text-amber-600 font-bold mt-1">Tugas ini sudah selesai.</p>
                  )}
                </div>
              </div>

              {/* Hak Akses Cards */}
              <div>
                <div className="flex justify-between items-center mb-3">
                  <label className="text-[14px] font-bold text-slate-900">Hak akses</label>
                  <span className="text-[11px] font-bold text-[#1687F5] bg-blue-50 px-3 py-1 rounded-full">
                    Bisa Pilih lebih dari satu
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {roleList.map((role) => {
                    const info = ROLE_INFO[role] || { ikon: 'fa-user', ket: '' };
                    const aktif = formData.roles.includes(role);
                    return (
                      <div
                        key={role}
                        onClick={() => toggleRole(role)}
                        className={`cursor-pointer rounded-2xl border-2 p-4 transition-all ${
                          aktif ? 'border-[#1687F5] bg-blue-50/30' : 'border-slate-200 bg-white hover:border-slate-300'
                        }`}
                      >
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center mb-3">
                          <i className={`fa-solid ${info.ikon} text-[14px]`}></i>
                        </div>
                        <div className="font-bold text-slate-900 text-[15px] mb-1">{role}</div>
                        <div className="text-[12px] text-slate-500 leading-snug">{info.ket}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Status Akun & Jenis Dosen */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-[14px] font-bold text-slate-900 mb-2">Status Akun</label>
                  <div className="relative">
                    <select
                      value={formData.status}
                      onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-xl pl-4 pr-10 py-3 text-[14px] font-medium text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all appearance-none cursor-pointer"
                    >
                      <option value="Aktif">Aktif</option>
                      <option value="Nonaktif">Nonaktif</option>
                      <option value="Diblokir">Diblokir</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-slate-500">
                      <i className="fa-solid fa-chevron-down text-[12px]"></i>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-[14px] font-bold text-slate-900 mb-2">Jenis Dosen</label>
                  <div className="relative">
                    <select
                      value={formData.tipe}
                      onChange={(e) => setFormData({ ...formData, tipe: e.target.value })}
                      className="w-full bg-white border border-slate-300 rounded-xl pl-4 pr-10 py-3 text-[14px] font-medium text-slate-800 focus:outline-none focus:border-[#1687F5] transition-all appearance-none cursor-pointer"
                    >
                      <option value="">Bukan dosen</option>
                      <option value="tetap">Dosen tetap</option>
                      <option value="partime">Dosen part-time</option>
                    </select>
                    <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none text-slate-500">
                      <i className="fa-solid fa-chevron-down text-[12px]"></i>
                    </div>
                  </div>
                  {formData.statusPegawai && (
                    <p className="text-[11px] text-slate-500 mt-1">Status di SISTER: {formData.statusPegawai}</p>
                  )}
                </div>
              </div>

              {/* Footer Tombol Aksi */}
              <div className="flex items-center justify-end gap-3 pt-6 border-t border-slate-100 mt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-2.5 bg-white border border-slate-300 text-slate-700 font-bold rounded-xl text-[14px] hover:bg-slate-50 transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-2.5 bg-[#1687F5] hover:bg-blue-600 disabled:opacity-60 text-white font-bold rounded-xl text-[14px] flex items-center gap-2 shadow-sm transition-all active:scale-95"
                >
                  <i className={`fa-solid ${saving ? 'fa-spinner fa-spin' : 'fa-save'} text-[13px]`}></i>{' '}
                  {saving ? 'Menyimpan...' : 'Simpan Data'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}