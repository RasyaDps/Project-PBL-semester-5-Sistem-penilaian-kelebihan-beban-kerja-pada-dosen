import { getActiveRole, kanonik } from './Auth';

// Pesan saat tabel honor kosong pada suatu periode.
// Admin Input (yang memegang sinkronisasi) cukup diberi tahu datanya belum ada.
// Role lain (Pimpinan, Keuangan, dsb.) tidak bisa menyinkronkan, jadi diarahkan meminta Admin Input.
export function pesanDataKosong(periode, { awalan = 'Belum ada data untuk' } = {}) {
  const dasar = `${awalan} ${periode || 'periode ini'}.`;
  if (kanonik(getActiveRole()) === 'Admin Input') return dasar;
  return `${dasar} Silakan minta Admin Input untuk melakukan sinkronisasi data.`;
}