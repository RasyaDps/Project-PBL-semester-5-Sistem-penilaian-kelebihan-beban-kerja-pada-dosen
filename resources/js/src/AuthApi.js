import { hapusSesi } from './Auth';

// Base URL: VITE_API_URL (default '/api'). Berdiri sendiri.
// Login memakai sesi (cookie) Laravel, jadi halaman harus dibuka dari alamat yang sama dengan API
// (mis. selalu http://127.0.0.1:8000, jangan campur dengan localhost).
const BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '/api';

// Laravel memasang cookie XSRF-TOKEN di setiap respons halaman; permintaan POST wajib mengirimnya kembali
function tokenCsrf() {
  try {
    const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  } catch (e) {
    return null;
  }
}

// Cookie XSRF-TOKEN baru ada setelah server membalas satu permintaan web. Di mode dev (Vite) halaman tidak
// menghasilkannya, jadi sebelum POST/PUT/DELETE kita memancing cookie itu dengan satu GET ringan.
async function pastikanCsrf() {
  if (tokenCsrf()) return;
  try {
    await fetch(`${BASE}/auth/me`, { credentials: 'same-origin', headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' } });
  } catch (e) {
    // diabaikan: request utama akan melaporkan kegagalan jaringan
  }
}

async function request(path, options = {}, { publik = false } = {}) {
  if (options.method && options.method.toUpperCase() !== 'GET') await pastikanCsrf();
  const csrf = tokenCsrf();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      credentials: 'same-origin',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
        ...(csrf ? { 'X-XSRF-TOKEN': csrf } : {}),
      },
    });
  } catch (e) {
    const err = new Error('Tidak dapat menghubungi server.');
    err.errors = {};
    throw err;
  }
  let body = null;
  try {
    body = await res.json();
  } catch (e) {
    body = null;
  }
  if (!res.ok) {
    let pesan = (body && body.message) || `Permintaan gagal (${res.status}).`;
    if (res.status === 429) pesan = 'Terlalu banyak percobaan login. Coba lagi sebentar lagi.';
    if (res.status === 419) pesan = 'Halaman sudah kedaluwarsa. Muat ulang halaman (F5) lalu coba lagi.';
    // sesi habis: salinan sesi di browser tidak berlaku lagi
    if (res.status === 401 && !publik) hapusSesi();
    const err = new Error(pesan);
    err.status = res.status;
    err.errors = (body && body.errors) || {};
    throw err;
  }
  return body;
}

export const authApi = {
  // -> { user: { nip, nama, roles: [] } }
  login: (nip, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ nip, password }) }, { publik: true }),
  me: async () => (await request('/auth/me')).user,
  profil: async () => (await request('/auth/profil')).data,
  // gagal mengakhiri sesi di server tidak boleh menahan pengguna keluar
  // mengembalikan alamat logout CAS bila pengguna masuk lewat SSO (browser harus diarahkan ke sana), selain itu null
  logout: async () => {
    try {
      const r = await request('/auth/logout', { method: 'POST' });
      return (r && r.cas_logout_url) || null;
    } catch (e) {
      return null;
    }
  },
};