import { laporSesiHabis } from './sesiHabis';
// API Sinkronisasi dan Data Honor BKD. Berdiri sendiri: tidak membutuhkan http.js.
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
    if (res.status === 401) laporSesiHabis();
    const err = new Error((body && body.message) || `Permintaan gagal (${res.status}).`);
    err.status = res.status;
    err.errors = (body && body.errors) || {};
    throw err;
  }
  return body;
}

export const honorApi = {
  // [{ kode: '20261', label: '2026/2027 Ganjil', terkini: true }, ...] terbaru dulu
  // dashboard: Pimpinan/Keuangan { totalDosen, pengajaran, nonPengajaran, menunggu, terverifikasi, ditolak } dan Super Admin
  dashboardRingkasan: async (smt) => (await request(`/dashboard/ringkasan?smt=${encodeURIComponent(smt)}`)).data,
  dashboardTotalHonor: async (smt) => (await request(`/dashboard/total-honor?smt=${encodeURIComponent(smt)}`)).data,
  dashboardAdmin: async () => (await request('/dashboard/admin')).data,
  // rekap honor per dosen (hanya yang terverifikasi Keuangan): { data, semester, pphPersen }
  rekapHonor: (smt) => request(`/rekap-honor?smt=${encodeURIComponent(smt)}`),
  semester: async () => (await request('/semester')).data || [],
  // semua pegawai ber-id_sdm: { dosen: [{ nip, idSdm, nama, jenis, kelompok }], tanpaIdSdm }
  dosenSinkron: async () => {
    const b = await request('/sinkron/dosen');
    return { dosen: b.data || [], tanpaIdSdm: b.tanpaIdSdm || 0 };
  },
  riwayat: async (sumber = '') => (await request(`/sinkron/riwayat${sumber ? `?sumber=${sumber}` : ''}`)).data || [],
  catatRiwayat: (payload) => request('/sinkron/riwayat', { method: 'POST', body: JSON.stringify(payload) }),
  // memproses SATU dosen untuk satu semester
  prosesDosen: async (smt, nip) =>
    (await request('/sinkron/proses', { method: 'POST', body: JSON.stringify({ smt, nip }) })).data,
  // sinkronisasi Academia: distribusi SKS SATU dosen untuk satu semester
  prosesAcademia: async (smt, nip) =>
    (await request('/sinkron/proses-academia', { method: 'POST', body: JSON.stringify({ smt, nip }) })).data,
  // distribusi SKS dosen yang sedang login (server memakai akun login, bukan parameter)
  distribusiSks: async (smt) => (await request(`/distribusi-sks?smt=${encodeURIComponent(smt)}`)).data,
  // honor pengajaran dan non-pengajaran dosen yang sedang login (server memakai akun login, bukan parameter)
  honorSaya: async (smt) => (await request(`/honor-saya?smt=${encodeURIComponent(smt)}`)).data,
  nonPengajaranSaya: async (smt) => (await request(`/honor-non-pengajaran-saya?smt=${encodeURIComponent(smt)}`)).data,
  // verifikasi Keuangan: jenis 'pengajaran' | 'non-pengajaran'; status 'terverifikasi' | 'ditolak' (ditolak wajib catatan)
  // -> { status, label, catatan, pada }
  verifikasi: async (jenis, idSdm, smt, status, catatan = '') =>
    (await request(`/verifikasi-honor/${jenis}`, { method: 'POST', body: JSON.stringify({ idSdm, smt, status, catatan }) })).data,
  // honor pengajaran per MINGGU (sumber Academia): ringkasan per dosen, rekap satu dosen, rekap dosen yang login
  mingguanDaftar: async (smt, q = '') =>
    request(`/honor-mingguan?smt=${encodeURIComponent(smt)}&q=${encodeURIComponent(q)}`),
  mingguanDetail: async (idSdm, smt) =>
    (await request(`/honor-mingguan/${encodeURIComponent(idSdm)}?smt=${encodeURIComponent(smt)}`)).data,
  mingguanSaya: async (smt) => (await request(`/honor-mingguan-saya?smt=${encodeURIComponent(smt)}`)).data,
  // tahap 2 sinkronisasi: non-pengajaran dan penunjang SATU dosen untuk satu semester
  prosesNonPengajaran: async (smt, nip) =>
    (await request('/sinkron/proses-non-pengajaran', { method: 'POST', body: JSON.stringify({ smt, nip }) })).data,
  // ringkasan per dosen: { data, semester, pphPersen }
  daftar: (smt, q = '') =>
    request(`/honor?smt=${encodeURIComponent(smt)}&q=${encodeURIComponent(q)}`),
  // honor non-pengajaran dan penunjang: ringkasan per dosen { data, jurusan, pphPersen, semester }
  nonPengajaranDaftar: (smt, jurusan = '', q = '') =>
    request(`/honor-non-pengajaran?smt=${encodeURIComponent(smt)}&jurusan=${encodeURIComponent(jurusan)}&q=${encodeURIComponent(q)}`),
  // rincian per jenis kegiatan satu dosen
  nonPengajaranDetail: async (idSdm, smt) =>
    (await request(`/honor-non-pengajaran/${encodeURIComponent(idSdm)}?smt=${encodeURIComponent(smt)}`)).data,
  // rincian kelas satu dosen
  detail: async (idSdm, smt) =>
    (await request(`/honor/${encodeURIComponent(idSdm)}?smt=${encodeURIComponent(smt)}`)).data,
};