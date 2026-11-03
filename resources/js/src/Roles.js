// Pengaturan tampilan dan tujuan tiap role.
// Kunci HARUS sama persis dengan nama_role di tabel roles.
export const ROLE_CONFIG = {
  'Pimpinan': {
    path: '/dashboard',
    desc: 'Masuk sebagai pimpinan',
    icon: 'fa-user-tie',
    card: 'hover:border-[#d9447e]',
    iconBox: 'bg-[#fce7f3] text-[#be185d]',
  },
  'Keuangan': {
    path: '/keuangan/dashboard',
    desc: 'Verifikasi data honorarium',
    icon: 'fa-wallet',
    card: 'hover:border-emerald-500',
    iconBox: 'bg-emerald-50 text-emerald-600',
  },
  'Super Admin': {
    path: '/superadmin/dashboard',
    desc: 'Kendali penuh sistem',
    icon: 'fa-user-shield',
    card: 'hover:border-purple-500',
    iconBox: 'bg-purple-50 text-purple-600',
  },
  'Admin Input': {
    path: '/admin-input/dashboard',
    desc: 'Pengelolaan data master & SKS',
    icon: 'fa-user-pen',
    card: 'hover:border-orange-500',
    iconBox: 'bg-orange-50 text-orange-600',
  },
  'Dosen': {
    path: '/dosen/dashboard',
    desc: 'Masuk sebagai pengajar',
    icon: 'fa-chalkboard-user',
    card: 'hover:border-slate-800',
    iconBox: 'bg-slate-100 text-slate-700',
  },
};

// Urutan tampil di halaman pilih role
export const ROLE_ORDER = Object.keys(ROLE_CONFIG);

// Path dashboard untuk sebuah role
export const rolePath = (namaRole) => ROLE_CONFIG[namaRole]?.path ?? '/';