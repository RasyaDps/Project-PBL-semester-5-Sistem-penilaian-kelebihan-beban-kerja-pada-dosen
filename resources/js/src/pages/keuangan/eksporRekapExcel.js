import { susunPerJurusan } from '../../rekapHonorUtil';

const RUPIAH = '"Rp" #,##0';
const BIRU = 'FFE8F1FD';
const GARIS = { style: 'thin', color: { argb: 'FF1E293B' } };
const KOTAK = { top: GARIS, left: GARIS, bottom: GARIS, right: GARIS };

function gayaHeader(row) {
  row.eachCell((c) => {
    c.font = { bold: true };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: BIRU } };
    c.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    c.border = KOTAK;
  });
  row.height = 30;
}

function judul(ws, teks, kolom, baris) {
  ws.mergeCells(baris, 1, baris, kolom);
  const c = ws.getCell(baris, 1);
  c.value = teks.nilai;
  c.font = { bold: !!teks.tebal, size: teks.ukuran || 11 };
}

/**
 * Buat dan unduh file .xlsx: sheet "Per Dosen" dan "Per Jurusan".
 * @param {{ semesterLabel:string, pphGolongan:object, perDosen:Array, namaFilter?:string }} p
 */
export async function eksporRekapExcel({ semesterLabel, pphGolongan = { IV: 15, III: 5, II: 0, I: 0 }, perDosen, namaFilter = '' }) {
  const ketPph = `PPh 21 menurut golongan (Gol IV ${pphGolongan.IV}%, Gol III ${pphGolongan.III}%, Gol II/I ${pphGolongan.II}%)`;
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sistem Integrasi Honorarium PNJ';
  wb.created = new Date();
  wb.calcProperties = { fullCalcOnLoad: true }; // paksa Excel menghitung ulang rumus saat file dibuka
  const jumlah = (arr, f) => arr.reduce((a, x) => a + (Number(x[f]) || 0), 0);

  // ---------- Sheet 1: Per Dosen ----------
  const ws = wb.addWorksheet('Per Dosen', { views: [{ state: 'frozen', ySplit: 5 }] });
  const KOL = 10;
  judul(ws, { nilai: 'REKAPITULASI HONORARIUM DOSEN (TERVERIFIKASI KEUANGAN)', tebal: true, ukuran: 14 }, KOL, 1);
  judul(ws, { nilai: `Periode: ${semesterLabel}${namaFilter ? ` | Filter: ${namaFilter}` : ''}` }, KOL, 2);
  judul(ws, { nilai: `Hanya honor yang sudah diverifikasi Keuangan. ${ketPph}.` }, KOL, 3);

  const h = ws.getRow(5);
  h.values = ['No', 'NIP', 'Nama Dosen', 'Jurusan / Prodi', 'Honor Pengajaran', 'Honor Non-Pengajaran', 'Total Bruto', 'Tarif PPh', 'PPh 21', 'Netto'];
  gayaHeader(h);

  perDosen.forEach((r, i) => {
    const n = 6 + i;
    const row = ws.getRow(n);
    row.values = [
      i + 1, r.nip || '', r.nama, r.jurusan || '-', r.pengajaran, r.nonPengajaran,
      { formula: `E${n}+F${n}`, result: r.bruto },
      (r.pphPersen ?? 0) / 100,
      { formula: `ROUND(G${n}*H${n},0)`, result: r.pajak },
      { formula: `G${n}-I${n}`, result: r.netto },
    ];
    row.eachCell((c, col) => {
      c.border = KOTAK;
      if (col >= 5) c.numFmt = col === 8 ? (Number.isInteger((r.pphPersen ?? 0)) ? '0%' : '0.0%') : RUPIAH;
      if (col === 1) c.alignment = { horizontal: 'center' };
      if (col === 2) c.numFmt = '@';
    });
  });

  const awal = 6;
  const akhir = 5 + perDosen.length;
  const t = ws.getRow(akhir + 1);
  t.getCell(1).value = 'Grand Total';
  ws.mergeCells(akhir + 1, 1, akhir + 1, 4);
  const hasilDosen = { E: jumlah(perDosen, 'pengajaran'), F: jumlah(perDosen, 'nonPengajaran'), G: jumlah(perDosen, 'bruto'), I: jumlah(perDosen, 'pajak'), J: jumlah(perDosen, 'netto') };
  ['E', 'F', 'G', null, 'I', 'J'].forEach((huruf, i) => {
    if (!huruf) return;
    const c = t.getCell(5 + i);
    // result = nilai siap tampil, supaya angka muncul juga di pratinjau / Protected View yang tidak menghitung rumus
    c.value = perDosen.length ? { formula: `SUM(${huruf}${awal}:${huruf}${akhir})`, result: hasilDosen[huruf] } : 0;
  });
  t.eachCell((c, col) => {
    c.font = { bold: true };
    c.border = KOTAK;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    if (col >= 5) c.numFmt = RUPIAH;
  });
  t.getCell(1).alignment = { horizontal: 'center' };
  [6, 20, 34, 38, 20, 22, 20, 10, 18, 20].forEach((w, i) => (ws.getColumn(i + 1).width = w));

  // ---------- Sheet 2: Per Jurusan ----------
  const wj = wb.addWorksheet('Per Jurusan', { views: [{ state: 'frozen', ySplit: 5 }] });
  const KJ = 8;
  judul(wj, { nilai: 'REKAPITULASI HONORARIUM PER JURUSAN (TERVERIFIKASI KEUANGAN)', tebal: true, ukuran: 14 }, KJ, 1);
  judul(wj, { nilai: `Periode: ${semesterLabel}` }, KJ, 2);
  judul(wj, { nilai: `${ketPph}.` }, KJ, 3);
  const hj = wj.getRow(5);
  hj.values = ['No', 'Jurusan', 'Jumlah Dosen', 'Honor Pengajaran', 'Honor Non-Pengajaran', 'Total Bruto', 'PPh 21', 'Netto'];
  gayaHeader(hj);
  const per = susunPerJurusan(perDosen);
  per.forEach((k, i) => {
    const n = 6 + i;
    const row = wj.getRow(n);
    row.values = [i + 1, k.nama, k.dosen, k.pengajaran, k.nonPengajaran, { formula: `D${n}+E${n}`, result: k.bruto }, k.pajak, { formula: `F${n}-G${n}`, result: k.netto }];
    row.eachCell((c, col) => {
      c.border = KOTAK;
      if (col >= 4) c.numFmt = RUPIAH;
      if (col === 1 || col === 3) c.alignment = { horizontal: 'center' };
    });
  });
  const aj = 5 + per.length;
  const tj = wj.getRow(aj + 1);
  tj.getCell(1).value = 'Grand Total';
  wj.mergeCells(aj + 1, 1, aj + 1, 2);
  const hasilJur = { C: jumlah(per, 'dosen'), D: jumlah(per, 'pengajaran'), E: jumlah(per, 'nonPengajaran'), F: jumlah(per, 'bruto'), G: jumlah(per, 'pajak'), H: jumlah(per, 'netto') };
  ['C', 'D', 'E', 'F', 'G', 'H'].forEach((huruf, i) => {
    tj.getCell(3 + i).value = per.length ? { formula: `SUM(${huruf}6:${huruf}${aj})`, result: hasilJur[huruf] } : 0;
  });
  tj.eachCell((c, col) => {
    c.font = { bold: true };
    c.border = KOTAK;
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    if (col >= 4) c.numFmt = RUPIAH;
    if (col === 3) c.alignment = { horizontal: 'center' };
  });
  tj.getCell(1).alignment = { horizontal: 'center' };
  [6, 42, 16, 22, 24, 20, 18, 20].forEach((w, i) => (wj.getColumn(i + 1).width = w));

  const buffer = await wb.xlsx.writeBuffer();
  return buffer;
}

/** Unduh buffer .xlsx di browser. */
export function unduhXlsx(buffer, namaFile) {
  const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = namaFile;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}