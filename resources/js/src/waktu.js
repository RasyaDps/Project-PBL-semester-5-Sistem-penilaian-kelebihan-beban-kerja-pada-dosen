// Pemformat waktu untuk data dari server.
//
// Server menyimpan created_at / updated_at dalam UTC dan mengirimnya tanpa keterangan zona, mis. "2026-12-11 03:15:00".
// Bila string seperti itu langsung dibaca browser, ia dianggap waktu lokal sehingga yang tampil tetap jam UTC (selisih 7 jam dari WIB).
// Di sini string tanpa zona diperlakukan sebagai UTC lalu ditampilkan dalam zona waktu perangkat pengguna.
//
// ZONA = undefined  -> ikut zona waktu perangkat (laptop di WIB tampil WIB, di WITA tampil WITA).
// Ingin dikunci ke WIB berapa pun zona perangkatnya? Ganti menjadi: const ZONA = 'Asia/Jakarta';
const ZONA = undefined;

// Ubah nilai dari server menjadi objek Date (null bila kosong / tidak valid).
export function keDate(v) {
  if (!v) return null;
  let s = String(v).trim().replace(' ', 'T');
  // punya jam tetapi tanpa penanda zona (Z atau +07:00) -> anggap UTC
  if (s.includes('T') && !/(Z|[+-]\d{2}:?\d{2})$/i.test(s)) s += 'Z';
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

// Contoh hasil: "11 Desember 2026, 10:15"
export function formatWaktu(v) {
  const d = keDate(v);
  if (!d) return v ? String(v) : '-';
  return (
    d.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric', timeZone: ZONA }) +
    ', ' +
    d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', timeZone: ZONA }).replace('.', ':')
  );
}

// Contoh hasil: "11 Des 2026, 10.15"
export function formatWaktuSingkat(v) {
  const d = keDate(v);
  if (!d) return v ? String(v) : '-';
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: ZONA });
}