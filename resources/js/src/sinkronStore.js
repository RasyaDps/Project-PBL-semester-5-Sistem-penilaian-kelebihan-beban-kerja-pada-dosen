import { useSyncExternalStore } from 'react';

// Penyimpanan status sinkronisasi DI LUAR komponen React.
// Proses sinkronisasi berjalan dari browser (satu permintaan per dosen). Bila statusnya disimpan di dalam komponen,
// pindah menu membuat komponen dibongkar: prosesnya jalan terus, tetapi progresnya hilang dan tombol sinkronisasi
// tampak bebas lagi. Dengan penyimpanan ini progres tetap ada saat pengguna kembali ke dashboard.
// Catatan: status ini hidup selama tab tidak dimuat ulang; memuat ulang halaman menghentikan proses.

const sedangJalan = new Set();

if (typeof window !== 'undefined') {
  // Peringatan bawaan browser bila tab ditutup / dimuat ulang saat sinkronisasi masih berjalan
  window.addEventListener('beforeunload', (e) => {
    if (sedangJalan.size > 0) {
      e.preventDefault();
      e.returnValue = '';
    }
  });
}

export function buatStore(nama, awal) {
  let state = awal;
  const pendengar = new Set();
  return {
    batal: { current: false }, // true = proses diminta berhenti
    selesai: null, // callback milik komponen yang sedang tampil (dipanggil saat proses selesai)
    get: () => state,
    set(p) {
      state = { ...state, ...(typeof p === 'function' ? p(state) : p) };
      if (state.berjalan) sedangJalan.add(nama);
      else sedangJalan.delete(nama);
      pendengar.forEach((l) => l());
    },
    subscribe(l) {
      pendengar.add(l);
      return () => pendengar.delete(l);
    },
  };
}

export function useStore(store) {
  return useSyncExternalStore(store.subscribe, store.get);
}
