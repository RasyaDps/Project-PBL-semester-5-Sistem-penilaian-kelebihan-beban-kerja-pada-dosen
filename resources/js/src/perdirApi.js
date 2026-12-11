import { laporSesiHabis } from './sesiHabis';
// API Dokumen Perdir. Unggah memakai multipart (FormData), jadi tidak memakai http.js yang selalu mengirim JSON.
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

async function request(path, { method = 'GET', form = null } = {}) {
  const csrf = tokenCsrf();
  const headers = { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
  if (csrf) headers['X-XSRF-TOKEN'] = csrf;
  let res;
  try {
    res = await fetch(`${BASE}${path}`, { method, headers, body: form, credentials: 'same-origin' });
  } catch (e) {
    throw Object.assign(new Error('Tidak dapat menghubungi server.'), { errors: {} });
  }
  let body = null;
  try {
    body = await res.json();
  } catch (e) {
    body = null;
  }
  if (!res.ok) {
    if (res.status === 401) laporSesiHabis();
    const errors = (body && body.errors) || {};
    const pertama = Object.values(errors)[0];
    throw Object.assign(new Error((Array.isArray(pertama) && pertama[0]) || (body && body.message) || `Permintaan gagal (${res.status}).`), {
      status: res.status,
      errors,
    });
  }
  return body;
}

function formDari(v) {
  const f = new FormData();
  f.append('nomor', v.nomor || '');
  f.append('judul', v.judul || '');
  if (v.tanggalPenetapan) f.append('tanggalPenetapan', v.tanggalPenetapan);
  f.append('berlaku', v.berlaku ? '1' : '0');
  if (v.berkas) f.append('berkas', v.berkas);
  return f;
}

export const perdirApi = {
  daftar: () => request('/perdir'),
  riwayat: async (id) => (await request(`/perdir/${id}/riwayat`)).data || [],
  riwayatSemua: async () => (await request('/perdir-riwayat')).data || [],
  tambah: async (v) => (await request('/perdir', { method: 'POST', form: formDari(v) })).data,
  ubah: async (id, v) => (await request(`/perdir/${id}`, { method: 'POST', form: formDari(v) })).data,
  hapus: (id) => request(`/perdir/${id}`, { method: 'DELETE' }),
  urlBerkas: (id, unduh = false) => `${BASE}/perdir/${id}/berkas${unduh ? '?unduh=1' : ''}`,
};