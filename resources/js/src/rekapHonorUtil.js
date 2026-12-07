import { JURUSAN_PRODI, cocokJurusan } from './FilterJurusan';

export const rp = (n) => `Rp ${Number(n || 0).toLocaleString('id-ID')}`;

/** Jumlahkan baris per dosen menjadi baris per jurusan (nama jurusan dari FilterJurusan; sisanya "Belum terpetakan"). */
export function susunPerJurusan(rows) {
  const kelompok = JURUSAN_PRODI.map((g) => ({ nama: `Jurusan ${g.nama}`, dosen: 0, pengajaran: 0, nonPengajaran: 0, bruto: 0, pajak: 0, netto: 0 }));
  const lain = { nama: 'Belum terpetakan / tanpa jurusan', dosen: 0, pengajaran: 0, nonPengajaran: 0, bruto: 0, pajak: 0, netto: 0 };
  for (const r of rows) {
    let idx = JURUSAN_PRODI.findIndex((_, i) => cocokJurusan(r.jurusan, `j${i}`));
    const k = idx >= 0 ? kelompok[idx] : lain;
    k.dosen += 1;
    for (const f of ['pengajaran', 'nonPengajaran', 'bruto', 'pajak', 'netto']) k[f] += r[f] || 0;
  }
  return [...kelompok, lain].filter((k) => k.dosen > 0);
}

export function jumlahkan(rows) {
  return rows.reduce(
    (t, r) => ({
      dosen: t.dosen + (r.dosen ?? 1),
      pengajaran: t.pengajaran + (r.pengajaran || 0),
      nonPengajaran: t.nonPengajaran + (r.nonPengajaran || 0),
      bruto: t.bruto + (r.bruto || 0),
      pajak: t.pajak + (r.pajak || 0),
      netto: t.netto + (r.netto || 0),
    }),
    { dosen: 0, pengajaran: 0, nonPengajaran: 0, bruto: 0, pajak: 0, netto: 0 }
  );
}