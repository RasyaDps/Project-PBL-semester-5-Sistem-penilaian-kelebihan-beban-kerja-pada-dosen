import { getToken, hapusSesi } from './Auth';

// Base URL: VITE_API_URL (default '/api'). Berdiri sendiri.
const BASE =
  (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_URL) || '/api';

async function request(path, options = {}, { publik = false } = {}) {
  const token = getToken();
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...options,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        ...(token && !publik ? { Authorization: `Bearer ${token}` } : {}),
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
    // token kedaluwarsa / dicabut: sesi di browser tidak berlaku lagi
    if (res.status === 401 && !publik) hapusSesi();
    const err = new Error(pesan);
    err.status = res.status;
    err.errors = (body && body.errors) || {};
    throw err;
  }
  return body;
}

export const authApi = {
  // -> { token, user: { nip, nama, roles: [] } }
  login: (nip, password) =>
    request('/auth/login', { method: 'POST', body: JSON.stringify({ nip, password }) }, { publik: true }),
  me: async () => (await request('/auth/me')).user,
  profil: async () => (await request('/auth/profil')).data,
  // gagal mencabut token di server tidak boleh menahan pengguna keluar
  logout: async () => {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch (e) {
      // diabaikan
    }
  },
};