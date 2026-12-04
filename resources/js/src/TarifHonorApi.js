// API Master Tarif SKS. Berdiri sendiri: tidak membutuhkan http.js.
// Base URL: VITE_API_URL (default '/api'). Login: sesi (cookie) Laravel.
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

export const tarifHonorApi = {
  daftar: async () => (await request('/tarif-honor')).data,
  opsi: async () => (await request('/tarif-honor/opsi')).data,
  tambah: (payload) => request('/tarif-honor', { method: 'POST', body: JSON.stringify(payload) }),
  ubah: (id, payload) => request(`/tarif-honor/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  sinkronAcademia: () => request('/tarif-honor/sinkron-academia', { method: 'POST' }),
  hapus: (id) => request(`/tarif-honor/${id}`, { method: 'DELETE' }),
};