// API Sinkronisasi dan Data Honor BKD. Berdiri sendiri: tidak membutuhkan http.js.
// Base URL: VITE_API_URL (default '/api'). Token: localStorage 'token'.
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

export const honorApi = {
  // [{ kode: '20261', label: '2026/2027 Ganjil', terkini: true }, ...] terbaru dulu
  semester: async () => (await request('/semester')).data || [],
  // semua pegawai ber-id_sdm: { dosen: [{ nip, idSdm, nama, jenis, kelompok }], tanpaIdSdm }
  dosenSinkron: async () => {
    const b = await request('/sinkron/dosen');
    return { dosen: b.data || [], tanpaIdSdm: b.tanpaIdSdm || 0 };
  },
  riwayat: async () => (await request('/sinkron/riwayat')).data || [],
  catatRiwayat: (payload) => request('/sinkron/riwayat', { method: 'POST', body: JSON.stringify(payload) }),
  // memproses SATU dosen untuk satu semester
  prosesDosen: async (smt, nip) =>
    (await request('/sinkron/proses', { method: 'POST', body: JSON.stringify({ smt, nip }) })).data,
  // tahap 2 sinkronisasi: non-pengajaran dan penunjang SATU dosen untuk satu semester
  prosesNonPengajaran: async (smt, nip) =>
    (await request('/sinkron/proses-non-pengajaran', { method: 'POST', body: JSON.stringify({ smt, nip }) })).data,
  // ringkasan per dosen: { data, semester, pphPersen }
  daftar: (smt, q = '') =>
    request(`/honor?smt=${encodeURIComponent(smt)}&q=${encodeURIComponent(q)}`),
  // rincian kelas satu dosen
  detail: async (idSdm, smt) =>
    (await request(`/honor/${encodeURIComponent(idSdm)}?smt=${encodeURIComponent(smt)}`)).data,
};