import { laporSesiHabis } from './sesiHabis';

// Pembungkus fetch untuk memanggil endpoint Laravel (satu domain, sesi ikut otomatis)
const csrf = () =>
  document.querySelector('meta[name="csrf-token"]')?.content ?? '';

export async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`/api${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-CSRF-TOKEN': csrf(),
    },
    credentials: 'same-origin',
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) laporSesiHabis();
    const err = new Error(data.message || 'Terjadi kesalahan, coba lagi.');
    err.status = res.status;
    throw err;
  }
  return data;
}