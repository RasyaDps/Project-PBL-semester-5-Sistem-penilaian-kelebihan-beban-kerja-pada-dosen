import React, { useState, useEffect, useMemo } from 'react';
import { honorApi } from '../../HonorApi';

const rp = (n) => `Rp ${Math.round(Number(n) || 0).toLocaleString('id-ID')}`;
const angka = (n) => String(Math.round(Number(n) * 100) / 100).replace('.', ',');

/**
 * Pecah satu kelas BKD menjadi baris tampilan per kategori: 100%, 50%, dan tidak dibayarkan (0%).
 * Rumus sama dengan server (PenghitungHonor): (SKS100 x tarif + SKS50 x tarif x 50%) x tatap muka.
 * Kelas berstatus "Selesai" (memenuhi SKS wajib) tetap ditampilkan, tetapi tidak ditagihkan (Rp 0),
 * sama seperti yang dilihat Pimpinan dan Keuangan.
 */
function pecahKelas(k, kalikanTatapMuka) {
  if (k.status !== 'Selesai' && k.status !== 'Beban lebih' && k.status !== 'Perlu cek manual') return [];
  const faktor = kalikanTatapMuka ? Number(k.tatapMuka) || 0 : 1;
  const dasar = {
    id: k.id,
    mataKuliah: k.mataKuliah,
    kelas: k.kelas || '-',
    metodePengajaran: k.tipeKelas || '-',
    jumlahDosen: k.jumlahDosen ?? '-',
    waktu: k.tatapMuka != null ? `${k.tatapMuka} Minggu` : '-',
    tarifBase: k.tarif,
    catatan: k.catatan,
    kodeMk: k.kodeMk,
  };

  // memenuhi SKS wajib: tampil sebagai penanda, tanpa honor
  if (k.status === 'Selesai') {
    return [{ ...dasar, kategori: 'wajib', sksNum: Number(k.sks) || 0, subtotal: 0 }];
  }

  // belum bisa dihitung (tarif/tatap muka kosong atau kelas perlu dicek): satu baris penanda
  const s100 = Number(k.sks100) || 0;
  const s50 = Number(k.sks50) || 0;
  const s0 = Number(k.sksTidakDibayar) || 0;
  if (k.status === 'Perlu cek manual' || k.total === null || k.total === undefined) {
    return [{ ...dasar, kategori: k.status === 'Perlu cek manual' ? 'cek' : 'tertunda', sksNum: Number(k.sks) || 0, subtotal: null }];
  }

  const bagian = [];
  if (s100 > 0) bagian.push({ ...dasar, kategori: '100%', sksNum: s100, tarifEfektif: k.tarif, subtotal: s100 * k.tarif * faktor });
  if (s50 > 0) bagian.push({ ...dasar, kategori: '50%', sksNum: s50, tarifEfektif: k.tarif * 0.5, subtotal: s50 * k.tarif * 0.5 * faktor });
  if (s0 > 0) bagian.push({ ...dasar, kategori: '0%', sksNum: s0, tarifEfektif: 0, subtotal: 0 });

  const total = s100 + s50 + s0;
  const terpecah = bagian.length > 1;
  return bagian.map((b, i) => ({
    ...b,
    isSplitParent: terpecah && i === 0,
    isSplitChild: terpecah && i > 0,
    splitInfo: terpecah ? `${angka(b.sksNum)}/${angka(total)} SKS` : null,
  }));
}

export default function HonorariumDosen() {
  const [semester, setSemester] = useState([]);
  const [smt, setSmt] = useState('');
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [pesanError, setPesanError] = useState('');
  const [pesanKosong, setPesanKosong] = useState('');

  useEffect(() => {
    honorApi
      .semester()
      .then((daftar) => {
        setSemester(daftar);
        const terkini = daftar.find((s) => s.terkini) || daftar[0];
        if (terkini) setSmt(terkini.kode);
      })
      .catch((e) => setPesanError(e.message));
  }, []);

  // data dosen yang sedang login (server mengambil dari akun login; tidak ada id dosen di permintaan)
  useEffect(() => {
    if (!smt) return undefined;
    let batal = false;
    setLoading(true);
    setPesanError('');
    setPesanKosong('');
    honorApi
      .honorSaya(smt)
      .then((d) => !batal && setData(d))
      .catch((e) => {
        if (batal) return;
        setData(null);
        // 404 = belum ada data / akun belum terhubung: informasi biasa, bukan kegagalan
        if (e.status === 404) setPesanKosong(e.message);
        else setPesanError(e.message);
      })
      .finally(() => !batal && setLoading(false));
    return () => {
      batal = true;
    };
  }, [smt]);

  const baris = useMemo(
    () => (data?.kelas || []).flatMap((k) => pecahKelas(k, data?.kalikanTatapMuka !== false)),
    [data]
  );
  // hanya kelebihan SKS yang sudah bisa dihitung (baris "memenuhi SKS wajib", "belum dihitung", "perlu dicek" tidak ikut)
  const totalSksLebih = baris.reduce((a, r) => a + (r.subtotal === null || r.kategori === 'wajib' ? 0 : r.sksNum || 0), 0);
  const adaTertunda = baris.some((r) => r.kategori === 'tertunda' || r.kategori === 'cek');

  const r = data?.ringkasan;
  const honorBruto = r?.bruto ?? 0;
  const pphPersen = data?.pphPersen ?? 0;
  const pajakPph = r?.pph ?? 0;
  const honorNetto = r?.netto ?? 0;
  const terverifikasi = data?.verifikasi?.status === 'terverifikasi';
  const ditolak = data?.verifikasi?.status === 'ditolak';

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8">
      <div className="w-full">
        {/* Header Detail & Filter Semester */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end mb-8 gap-4">
          <div>
            <h1 className="text-[28px] font-extrabold text-black mb-2">Rincian Honorarium</h1>
            <p className="text-[16px] text-slate-600 font-medium">
              Penjabaran mata kuliah dan perhitungan nominal Kelebihan SKS periode ini.
            </p>
            {data && (
              <p className="text-[14px] text-slate-500 font-medium mt-1">
                {data.nama}
                {data.kelompok ? ` · Kelompok ${data.kelompok}` : ''}
                {data.golongan ? ` · ${data.golongan}` : ''}
                {data.jabatanFungsional ? ` · ${data.jabatanFungsional}` : ''}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {/* Filter Semester */}
            <div className="flex items-center bg-white border border-slate-300 rounded-lg px-3 py-2 shadow-sm">
              <i className="fa-solid fa-filter text-slate-400 mr-2 text-[14px]"></i>
              <select
                value={smt}
                onChange={(e) => setSmt(e.target.value)}
                className="bg-transparent border-none text-[14px] font-bold text-slate-700 focus:outline-none cursor-pointer"
              >
                {semester.map((x) => (
                  <option key={x.kode} value={x.kode}>
                    {x.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Status Verifikasi */}
            {data &&
              (terverifikasi ? (
                <div className="flex items-center gap-2 text-green-700 bg-green-50 px-5 py-2.5 rounded-lg border border-green-300 shadow-sm">
                  <i className="fa-solid fa-check-circle text-[16px]"></i>
                  <span className="font-bold text-[15px]">Terverifikasi Keuangan</span>
                </div>
              ) : ditolak ? (
                <div className="flex items-center gap-2 text-red-600 bg-red-50 px-5 py-2.5 rounded-lg border border-red-200 shadow-sm">
                  <i className="fa-solid fa-circle-xmark text-[16px]"></i>
                  <span className="font-semibold text-[15px]">Ditolak Keuangan</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-orange-600 bg-orange-50 px-5 py-2.5 rounded-lg border border-orange-200 shadow-sm">
                  <i className="fa-solid fa-clock-rotate-left text-[16px]"></i>
                  <span className="font-semibold text-[15px]">Menunggu Verifikasi Keuangan</span>
                </div>
              ))}
          </div>
        </div>

        {pesanError && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
        )}
        {data?.verifikasi?.catatan && ditolak && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">
            Catatan Keuangan: {data.verifikasi.catatan}
          </div>
        )}
        {adaTertunda && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 text-[14px] font-medium px-4 py-3">
            Sebagian kelas belum bisa dihitung honornya (data tarif, tatap muka, atau status kelas belum lengkap). Hubungi admin bila berlanjut.
          </div>
        )}

        <div className="flex flex-col gap-8 w-full">
          {/* Tabel Utama Rincian Mata Kuliah */}
          <div className="w-full bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-max">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider">MATA KULIAH</th>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">KELAS</th>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">METODE PENGAJARAN</th>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">JUMLAH DOSEN</th>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">KATEGORI SKS</th>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">SKS LEBIH</th>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-center">WAKTU</th>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-right">TARIF/SKS</th>
                  <th className="px-6 py-5 text-[14px] font-bold text-black tracking-wider text-right">SUBTOTAL</th>
                </tr>
              </thead>
              <tbody className="text-[14px] md:text-[15px] text-slate-700 font-medium">
                {loading ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-10 text-center text-slate-400 font-bold">Memuat...</td>
                  </tr>
                ) : baris.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="px-6 py-10 text-center text-slate-400 font-bold">
                      {pesanKosong ||
                        (data
                          ? 'Tidak ada kelebihan SKS yang dibayarkan pada periode ini.'
                          : 'Belum ada data pada periode ini.')}
                    </td>
                  </tr>
                ) : (
                  baris.map((item, idx) => (
                    <tr
                      key={`${item.id}-${item.kategori}-${idx}`}
                      className={`hover:bg-slate-50 transition-colors ${
                        item.isSplitParent ? 'border-b border-dashed border-orange-200' : 'border-b border-slate-100'
                      } ${
                        item.kategori === '50%'
                          ? 'bg-orange-50/25'
                          : item.kategori === '0%' || item.kategori === 'wajib'
                          ? 'bg-slate-50/40 text-slate-400'
                          : ''
                      }`}
                    >
                      {/* KOLOM MATA KULIAH (dengan indikator split/pecahan) */}
                      <td className="px-6 py-5">
                        {item.isSplitChild ? (
                          <div className="flex items-center gap-2.5 pl-4">
                            <span className="text-orange-400 font-bold text-[16px] leading-none">↳</span>
                            <div>
                              <div className="font-bold text-slate-700">{item.mataKuliah}</div>
                              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-orange-100/80 text-orange-700 text-[11px] font-bold">
                                Sisa Split ({item.splitInfo})
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-slate-900">{item.mataKuliah}</div>
                            {item.kodeMk && <div className="text-[12px] text-slate-400 font-semibold tracking-wide">{item.kodeMk}</div>}
                            {item.isSplitParent && (
                              <span className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded bg-blue-50 border border-blue-200 text-[#1687F5] text-[11px] font-bold">
                                <i className="fa-solid fa-code-branch text-[10px]"></i>
                                Split Kuota ({item.splitInfo})
                              </span>
                            )}
                            {item.catatan && <div className="text-[11px] text-amber-600 mt-1 max-w-[280px] font-medium">{item.catatan}</div>}
                          </div>
                        )}
                      </td>

                      <td className="px-6 py-5 text-center">
                        <span
                          className={`inline-block px-3 py-1 border rounded-md font-bold text-[12px] ${
                            String(item.kelas).includes('MSU')
                              ? 'border-red-200 text-red-600 bg-red-50'
                              : String(item.kelas).includes('CCIT')
                              ? 'border-blue-200 text-blue-700 bg-blue-50'
                              : 'border-slate-300 text-slate-700 bg-slate-100'
                          }`}
                        >
                          {item.kelas}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-center text-slate-600 font-medium">{item.metodePengajaran}</td>
                      <td className="px-6 py-5 text-center font-bold text-slate-800">{item.jumlahDosen}</td>
                      <td className="px-6 py-5 text-center">
                        <span
                          className={`px-3 py-1.5 border rounded-md font-bold text-[11px] md:text-[12px] ${
                            item.kategori === '100%'
                              ? 'border-green-200 text-green-700 bg-green-50'
                              : item.kategori === '50%'
                              ? 'border-orange-200 text-orange-700 bg-orange-50'
                              : item.kategori === '0%'
                              ? 'border-slate-200 text-slate-400 bg-slate-100'
                              : item.kategori === 'wajib'
                              ? 'border-slate-200 text-slate-500 bg-slate-50'
                              : 'border-amber-200 text-amber-700 bg-amber-50'
                          }`}
                        >
                          {item.kategori === 'wajib'
                            ? 'Memenuhi SKS Wajib'
                            : item.kategori === 'tertunda'
                            ? 'Belum dihitung'
                            : item.kategori === 'cek'
                            ? 'Perlu dicek'
                            : `Kelebihan SKS (${item.kategori})`}
                        </span>
                      </td>
                      <td
                        className={`px-6 py-5 text-center font-bold ${
                          item.kategori === '0%' || item.kategori === 'wajib' ? 'text-slate-400' : item.kategori === '50%' ? 'text-orange-600' : 'text-[#1687F5]'
                        }`}
                      >
                        {angka(item.sksNum)} SKS
                      </td>
                      <td className="px-6 py-5 text-center text-slate-500">{item.waktu}</td>

                      {/* TARIF/SKS */}
                      <td className="px-6 py-5 text-right">
                        {item.subtotal === null || item.kategori === 'wajib' ? (
                          <span className="text-slate-400">-</span>
                        ) : item.kategori === '100%' ? (
                          <span className="text-slate-500">{rp(item.tarifBase)}</span>
                        ) : item.kategori === '50%' ? (
                          <div>
                            <div className="text-slate-400 line-through text-[12px]">{rp(item.tarifBase)}</div>
                            <div className="text-orange-600 font-bold">{rp(item.tarifEfektif)}</div>
                          </div>
                        ) : (
                          <div>
                            <div className="text-slate-400 line-through text-[12px]">{rp(item.tarifBase)}</div>
                            <div className="text-slate-400 font-bold">Rp 0</div>
                          </div>
                        )}
                      </td>

                      {/* SUBTOTAL */}
                      <td className="px-6 py-5 text-right font-bold text-black">
                        {item.subtotal === null ? (
                          <span className="text-slate-400 font-normal">-</span>
                        ) : item.subtotal > 0 ? (
                          rp(item.subtotal)
                        ) : (
                          <span className="text-slate-400 font-normal">Rp 0</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}

                {/* BARIS TOTAL TABEL */}
                {baris.length > 0 && (
                  <tr className="bg-slate-100/50 border-t-2 border-slate-300">
                    <td colSpan="5" className="px-6 py-5 text-right font-extrabold text-slate-800 text-[15px]">
                      TOTAL KESELURUHAN
                    </td>
                    <td className="px-6 py-5 text-center font-extrabold text-[#1687F5] text-[15px]">{angka(totalSksLebih)} SKS</td>
                    <td colSpan="2"></td>
                    <td className="px-6 py-5 text-right font-extrabold text-black text-[15px]">{rp(honorBruto)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Kotak Ringkasan Pembayaran */}
          {data && (
            <div className="w-full md:w-[480px] self-end bg-white border-2 border-slate-100 rounded-2xl p-8 shadow-sm">
              <h3 className="text-[18px] font-extrabold text-black mb-6 border-b border-slate-100 pb-4">Ringkasan Pembayaran</h3>

              <div className="flex justify-between items-center mb-4">
                <span className="text-[15px] text-slate-600 font-medium">Beban Mengajar Wajib</span>
                <span className="text-[15px] text-slate-400 font-bold">
                  {data.sksWajib != null ? `${data.sksWajib} SKS` : '-'} (Tidak dihitung)
                </span>
              </div>

              <div className="flex justify-between items-center mb-6">
                <span className="text-[15px] text-slate-600 font-medium">Honor Bruto</span>
                <span className="text-[15px] text-black font-bold">{rp(honorBruto)}</span>
              </div>
              <div className="flex justify-between items-center mb-8">
                <span className="text-[15px] text-slate-600 font-medium">Potongan PPh 21 ({String(pphPersen).replace('.', ',')}%)</span>
                <span className="text-[15px] text-red-500 font-bold">-{rp(pajakPph)}</span>
              </div>

              <div className="border-t-2 border-dashed border-slate-200 my-6"></div>

              <div className="flex justify-between items-center bg-blue-50 p-4 rounded-xl">
                <span className="text-[18px] text-[#1687F5] font-extrabold">Honor Netto</span>
                <span className="text-[18px] text-[#1687F5] font-extrabold">{rp(honorNetto)}</span>
              </div>
            </div>
          )}

          <p className="text-[12px] text-slate-500 flex items-center justify-end gap-2 font-medium">
            <i className="fa-solid fa-circle-info bg-slate-400 text-white rounded-full p-0.5 text-[10px]"></i> Sesuai Perdir PNJ. SKS Wajib tidak masuk tagihan honor kelebihan SKS.
          </p>
        </div>
      </div>
    </div>
  );
}