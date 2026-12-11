import { laporSesiHabis } from './sesiHabis';
// API Master Tarif Non-Pengajaran. Berdiri sendiri, sama pola dengan tarifHonorApi.js.
const BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '/api';

async function request(path, options = {}) {
  let csrf = null;
  try {
    const m = document.cookie.match(/(?:^|;\s*)XSRF-TOKEN=([^;]+)/);
    csrf = m ? decodeURIComponent(m[1]) : null;
  } catch (e) {
    csrf = null;
  }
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
    if (res.status === 401) laporSesiHabis();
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