// Pembungkus fetch untuk API Laravel (dipakai tarifHonorApi.js; pegawaiApi.js boleh dialihkan ke sini nanti).
// Base URL: VITE_API_URL (default '/api'). Token: localStorage 'token' (sesuaikan dengan cara loginmu).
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

export async function request(path, options = {}) {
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