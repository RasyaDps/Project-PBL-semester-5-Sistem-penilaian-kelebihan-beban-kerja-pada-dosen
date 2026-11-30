// Sesi login di browser: data pengguna dan role yang sedang aktif.
// Login yang sebenarnya ada di sesi (cookie) Laravel; di sini hanya salinan data pengguna untuk tampilan.
// K_TOKEN hanya untuk membersihkan token sisa versi lama.
const K_TOKEN = 'token';
const K_USER = 'user';
const K_ROLE = 'role_aktif';

function baca(kunci) {
  try {
    return localStorage.getItem(kunci);
  } catch (e) {
    return null;
  }
}
function tulis(kunci, nilai) {
  try {
    if (nilai === null || nilai === undefined) localStorage.removeItem(kunci);
    else localStorage.setItem(kunci, nilai);
  } catch (e) {
    // penyimpanan diblokir: sesi tidak bisa disimpan
  }
}

// Halaman awal tiap role (sama dengan route di App.jsx)
export const DASHBOARD_ROLE = {
  Pimpinan: '/dashboard',
  Keuangan: '/keuangan/dashboard',
  'Super Admin': '/superadmin/dashboard',
  'Admin Input': '/admin-input/dashboard',
  Dosen: '/dosen/dashboard',
};

// Nama role di tabel roles boleh ditulis beda (huruf besar/kecil, spasi, garis bawah): disamakan ke nama baku di atas
const NAMA_BAKU = {
  pimpinan: 'Pimpinan',
  keuangan: 'Keuangan',
  superadmin: 'Super Admin',
  administrator: 'Super Admin',
  admininput: 'Admin Input',
  dosen: 'Dosen',
};
export const kanonik = (role) => NAMA_BAKU[String(role || '').toLowerCase().replace(/[^a-z0-9]/g, '')] || null;
export const pathDashboard = (role) => DASHBOARD_ROLE[kanonik(role)] || null;
// Role milik pengguna (nama persis dari database) yang setara dengan nama baku tertentu
export const cocokRole = (roles, nama) => (roles || []).find((r) => kanonik(r) && kanonik(r) === kanonik(nama)) || null;

export function getUser() {
  try {
    const mentah = baca(K_USER);
    return mentah ? JSON.parse(mentah) : null;
  } catch (e) {
    return null;
  }
}

export const getRoles = () => {
  const r = getUser()?.roles;
  return Array.isArray(r) ? r : [];
};

export const sudahLogin = () => Boolean(getUser());

// Role aktif: yang dipilih pengguna; bila hanya punya satu role, itulah role aktifnya
export function getActiveRole() {
  const roles = getRoles();
  const dipilih = baca(K_ROLE);
  if (dipilih && roles.includes(dipilih)) return dipilih;
  return roles.length === 1 ? roles[0] : null;
}

export const setActiveRole = (role) => tulis(K_ROLE, role);

export function simpanSesi({ user }) {
  tulis(K_TOKEN, null);
  tulis(K_USER, JSON.stringify(user));
  tulis(K_ROLE, null);
}

// Data pengguna dari server lebih baru (mis. role diubah admin): perbarui, role aktif dicek ulang
export function perbaruiUser(user) {
  tulis(K_USER, JSON.stringify(user));
  const aktif = baca(K_ROLE);
  if (aktif && !(user.roles || []).includes(aktif)) tulis(K_ROLE, null);
}

export function hapusSesi() {
  tulis(K_TOKEN, null);
  tulis(K_USER, null);
  tulis(K_ROLE, null);
}

/**
 * Tujuan setelah login: satu role -> langsung ke dashboard role itu; lebih dari satu -> halaman pilih role.
 * @returns {string|null} path, atau null bila satu-satunya role belum punya halaman dashboard
 */
export function tujuanSetelahLogin(user) {
  const roles = (user && user.roles) || [];
  if (roles.length === 1) {
    const path = pathDashboard(roles[0]);
    if (path) setActiveRole(roles[0]);
    return path;
  }
  return roles.length > 1 ? '/select-role' : null;
}