// Pemanggil API Laravel untuk manajemen pengguna.
// Base URL: VITE_API_URL di .env frontend (mis. http://localhost:8000/api), default '/api'.
// Token: dibaca dari localStorage 'token' (sesuaikan dengan cara login-mu).
const BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '/api';

function headers() {
  let token = null;
  try {
    token = localStorage.getItem('token');
  } catch (e) {
    token = null;
  }
  return {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

async function request(path, options = {}) {
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { ...options, headers: headers() });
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
  tambah: (payload) => request('/pegawai', { method: 'POST', body: JSON.stringify(payload) }),
  ubah: (nip, payload) =>
    request(`/pegawai/${encodeURIComponent(nip)}`, { method: 'PUT', body: JSON.stringify(payload) }),
  hapus: (nip) => request(`/pegawai/${encodeURIComponent(nip)}`, { method: 'DELETE' }),
};