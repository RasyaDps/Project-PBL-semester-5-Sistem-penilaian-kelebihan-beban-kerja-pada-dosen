// Pemanggil API Laravel untuk manajemen pengguna.
// Base URL: VITE_API_URL di .env frontend (mis. http://localhost:8000/api), default '/api'.
// Login: sesi (cookie) Laravel.
const BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '/api';

function tokenCsrf() {
  try {
    const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  } catch (e) {
    return null;
  }
}

// Login memakai sesi (cookie) Laravel: cookie ikut terkirim otomatis, permintaan non-GET membawa token XSRF
function headers() {
  const csrf = tokenCsrf();
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(csrf ? { 'X-XSRF-TOKEN': csrf } : {}),
  };
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { ...options, credentials: 'same-origin', headers: headers() });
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
    const err = new Error((body && body.message) || `Permintaan gagal (${res.status}).`);
    err.status = res.status;
    err.errors = (body && body.errors) || {};
    throw err;
  }
  return body;
}

export const pegawaiApi = {
  daftar: async () => (await request('/pegawai')).data,
  role: async () => (await request('/roles')).data,
  cariSister: async ({ nama, nip }) =>
    (await request('/pegawai/cari-sister', { method: 'POST', body: JSON.stringify({ nama, nip }) })).data,
  cariAcademia: async ({ nama, nip }) =>
    (await request('/pegawai/cari-academia', { method: 'POST', body: JSON.stringify({ nama, nip }) })).data,
  tambah: (payload) => request('/pegawai', { method: 'POST', body: JSON.stringify(payload) }),
  ubah: (nip, payload) =>
    request(`/pegawai/${encodeURIComponent(nip)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  // tarik pegawai dari Academia: satu halaman daftar, lalu satu pegawai per permintaan
  academiaHalaman: async (page) => {
    const b = await request(`/pegawai/academia/halaman?page=${page}`);
    return { data: b.data || [], halamanMaks: b.halamanMaks || 14 };
  },
  academiaProses: async (idSdm, hanyaDosen = false) =>
    (await request('/pegawai/academia/proses', { method: 'POST', body: JSON.stringify({ idSdm, hanyaDosen }) })).data,
  hapus: (nip) => request(`/pegawai/${encodeURIComponent(nip)}`, { method: 'DELETE' }),
};