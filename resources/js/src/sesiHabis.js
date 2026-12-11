// Pemberitahuan global saat sesi login habis (server membalas 401).
// Semua pemanggil API cukup memanggil laporSesiHabis(); pop-up-nya dirender satu kali oleh SesiHabisModal di App.jsx.

const pendengar = new Set();

export function laporSesiHabis() {
  pendengar.forEach((f) => f());
}

export function dengarSesiHabis(f) {
  pendengar.add(f);
  return () => pendengar.delete(f);
}