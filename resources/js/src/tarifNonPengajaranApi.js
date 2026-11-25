// API Master Tarif Non-Pengajaran. Berdiri sendiri, sama pola dengan tarifHonorApi.js.
const BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '/api';

async function request(path, options = {}) {
  let token = null;
  try {
    token = localStorage.getItem('token');
  } catch (e) {
    token = null;
  }
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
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
    const err = new Error((body && body.message) || `Permintaan gagal (${res.status}).`);
    err.status = res.status;
    err.errors = (body && body.errors) || {};
    throw err;
  }
  return body;
}

export const tarifNonPengajaranApi = {
  daftar: async () => {
    const r = await request('/tarif-non-pengajaran');
    return Array.isArray(r && r.data) ? r.data : [];
  },
  ubah: (id, payload) => request(`/tarif-non-pengajaran/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
};