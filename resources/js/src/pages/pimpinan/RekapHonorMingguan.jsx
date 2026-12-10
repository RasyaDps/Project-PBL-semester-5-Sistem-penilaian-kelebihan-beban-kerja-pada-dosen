import { useEffect, useMemo, useState } from 'react';
import { honorApi } from '../../HonorApi';

const rp = (n) => (n === null || n === undefined ? '-' : `Rp ${Math.round(n).toLocaleString('id-ID')}`);
const sks = (n) => (n === null || n === undefined ? '-' : String(Number(n)).replace('.', ','));
const tgl = (t) => {
  if (!t) return '-';
  const [y, m, d] = t.split('-');
  return `${d}/${m}/${y}`;
};

function Lencana({ teks }) {
  const warna = teks.includes('Tidak dibayar')
    ? 'bg-red-50 text-red-600'
    : teks.includes('100%') || teks.includes('50%')
    ? 'bg-amber-50 text-amber-700'
    : 'bg-slate-100 text-slate-600';
  return <span className={`inline-block px-2.5 py-1 rounded-full text-[12px] font-bold ${warna}`}>{teks}</span>;
}

// Rekap honor mengajar per minggu untuk SATU dosen. Pakai idSdm (Pimpinan/Keuangan) atau saya (dosen login).
// dataAwal hanya untuk pengujian.
// Status realisasi sesi dari Academia (kolom status rencana-jadwal): "sesuai" = berjalan sesuai rencana.
function BadgeRealisasi({ status }) {
  if (!status) return null;
  const t = String(status).toLowerCase();
  let gaya = 'border-slate-300 bg-slate-50 text-slate-600';
  let ikon = 'fa-circle-info';
  if (t.includes('tidak') || t.includes('belum') || t.includes('batal') || t.includes('tolak')) {
    gaya = 'border-red-200 bg-red-50 text-red-600';
    ikon = 'fa-circle-xmark';
  } else if (t.includes('sesuai') || t.includes('selesai') || t.includes('terlaksana') || t.includes('hadir')) {
    gaya = 'border-green-300 bg-green-50 text-green-700';
    ikon = 'fa-circle-check';
  } else {
    gaya = 'border-amber-200 bg-amber-50 text-amber-700';
    ikon = 'fa-clock';
  }
  const label = String(status).charAt(0).toUpperCase() + String(status).slice(1);
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-bold ${gaya}`}>
      <i className={`fa-solid ${ikon}`}></i> {label}
    </span>
  );
}

export default function RekapHonorMingguan({ idSdm, smt, saya = false, dataAwal = null }) {
  const [data, setData] = useState(dataAwal);
  const [galat, setGalat] = useState('');
  const [memuat, setMemuat] = useState(!dataAwal);
  const [pilih, setPilih] = useState(null); // minggu yang dibuka
  const [jurusan, setJurusan] = useState('');

  useEffect(() => {
    if (dataAwal) return undefined;
    let batal = false;
    setMemuat(true);
    setGalat('');
    setData(null);
    (saya ? honorApi.mingguanSaya(smt) : honorApi.mingguanDetail(idSdm, smt))
      .then((d) => !batal && setData(d))
      .catch((e) => !batal && setGalat(e.message))
      .finally(() => !batal && setMemuat(false));
    return () => {
      batal = true;
    };
  }, [idSdm, smt, saya, dataAwal]);

  const daftarJurusan = useMemo(() => {
    const set = new Set();
    (data?.minggu || []).forEach((m) => m.kelas.forEach((k) => set.add(k.jurusan || k.prodi || '-')));
    return [...set].sort();
  }, [data]);

  // Dengan filter jurusan: hanya kelas jurusan itu, angka minggu dihitung ulang dari kelas yang tersisa
  const tampil = useMemo(() => {
    if (!data) return null;
    if (!jurusan) return { minggu: data.minggu, total: data.total };
    const pph = data.pphPersen || 0;
    const minggu = data.minggu
      .map((m) => {
        const kelas = m.kelas.filter((k) => (k.jurusan || k.prodi || '-') === jurusan);
        const j = (f) => kelas.reduce((a, k) => a + (Number(k[f]) || 0), 0);
        const bruto = kelas.reduce((a, k) => a + (k.honor || 0), 0);
        const pajak = Math.round((bruto * pph) / 100);
        return { ...m, kelas, totalSks: j('sks'), sksWajib: j('sksWajib'), sks100: j('sks100'), sks50: j('sks50'),
          sksTidakDibayar: j('sksTidakDibayar'), bruto, pph: pajak, netto: bruto - pajak };
      })
      .filter((m) => m.kelas.length > 0);
    const bruto = minggu.reduce((a, m) => a + m.bruto, 0);
    const pajak = Math.round((bruto * pph) / 100);
    return { minggu, total: { ...data.total, jumlahMinggu: minggu.length, bruto, pph: pajak, netto: bruto - pajak } };
  }, [data, jurusan]);

  if (memuat) return <div className="p-6 text-slate-500 font-medium">Memuat rekap mingguan…</div>;
  if (galat) return <div className="p-6 text-red-600 font-medium">{galat}</div>;
  if (!data) return null;

  const t = tampil.total;
  const bebanLebih = (m) => (Number(m.sks100) || 0) + (Number(m.sks50) || 0) + (Number(m.sksTidakDibayar) || 0);
  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
      <div className="px-6 py-5 border-b border-slate-200">
        <h2 className="text-[18px] font-bold text-slate-900">Rekap Data Honor Mengajar Dosen</h2>
        <p className="text-[13px] text-slate-500 font-medium mt-1">
          {data.nama} · {[data.jabatanFungsional, data.golongan].filter(Boolean).join(' · ') || 'jabatan belum ada'}
          {data.tanggalMulai ? ` · Minggu 1 mulai ${tgl(data.tanggalMulai)}` : ''}
        </p>
        <div className="mt-3 flex items-center gap-2">
          <label className="text-[13px] font-bold text-slate-600">Jurusan</label>
          <select value={jurusan} onChange={(e) => setJurusan(e.target.value)}
            className="border border-slate-300 rounded-lg px-3 py-1.5 text-[13px] font-medium bg-white">
            <option value="">Semua jurusan</option>
            {daftarJurusan.map((j) => <option key={j} value={j}>{j}</option>)}
          </select>
        </div>
        {data.jenis !== 'tetap' && (
          <p className="mt-2 text-[13px] text-amber-700 font-medium">
            {data.jenis === 'partime' ? 'Dosen part-time: honor mengikuti kontrak, tidak dihitung di sini.' : 'NIP belum terdaftar sebagai dosen tetap: honor tidak dihitung.'}
          </p>
        )}
        {data.banding && data.banding.status !== 'nonaktif' && (
          <div className="mt-2 text-[13px] font-medium">
            {data.banding.status === 'belum_ditarik' && (
              <p className="text-slate-500">Status belum dibandingkan dengan BKD SISTER (data BKD belum ditarik; jalankan sinkronisasi pengajaran).</p>
            )}
            {(data.banding.pesan || []).map((p, i) => (
              <p key={i} className="text-amber-700">{p}</p>
            ))}
            {data.banding.status === 'memenuhi' && data.banding.jumlahBeda === 0 && (
              <p className="text-green-700">Status kelas sama dengan BKD SISTER (simpulan asesor: M).</p>
            )}
            {data.banding.jumlahBeda > 0 && (
              <div className="mt-1 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
                <div className="font-bold">{data.banding.jumlahBeda} kelas berbeda dengan BKD SISTER ({data.banding.sumber === 'sister'
                    ? 'honor mengikuti SISTER'
                    : 'honor tetap mengikuti status Academia, SISTER hanya pembanding'})</div>
                <ul className="mt-1 list-disc pl-5 text-[12.5px]">
                  {data.banding.daftarBeda.map((b, i) => (
                    <li key={i}>
                      {b.mataKuliah} ({b.kelas || '-'}): SISTER {b.sister || '-'}, Academia {b.academia || '-'}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
        {t.adaTarifKosong && data.jenis === 'tetap' && (
          <p className="mt-2 text-[13px] text-amber-700 font-medium">Ada kelas yang tarifnya belum ketemu; honornya belum ikut dijumlahkan (lihat catatan di detail minggu).</p>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[14px]">
          <thead className="bg-[#F8FAFC] border-b border-slate-200">
            <tr className="text-slate-800">
              {['No', 'Minggu', 'Total SKS', 'Beban Lebih', 'Bruto', 'Pajak', 'Netto', 'Aksi'].map((h) => (
                <th key={h} className="px-6 py-4 font-bold text-center">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="font-medium text-slate-700">
            {tampil.minggu.length === 0 ? (
              <tr>
                <td colSpan="8" className="px-6 py-10 text-center text-slate-400 font-bold">
                  {data.adaSesi ? 'Tidak ada minggu yang bisa dihitung.' : 'Belum ada jadwal pertemuan. Jalankan sinkronisasi Academia.'}
                </td>
              </tr>
            ) : (
              tampil.minggu.map((m, i) => (
                <tr key={m.minggu} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-6 py-4 text-center font-bold">{i + 1}</td>
                  <td className="px-6 py-4 text-center">
                    <div className="font-bold text-black">{m.label}</div>
                    <div className="text-[12px] text-slate-500">{tgl(m.tglAwal)} – {tgl(m.tglAkhir)}</div>
                  </td>
                  <td className="px-6 py-4 text-center">{sks(m.totalSks)}</td>
                  <td className="px-6 py-4 text-center">
                    {bebanLebih(m) > 0 ? (
                      <span className="font-bold text-amber-600">{sks(bebanLebih(m))} SKS</span>
                    ) : (
                      <span className="text-slate-400">0 SKS</span>
                    )}
                  </td>
                  <td className="px-6 py-4 text-center">{rp(m.bruto)}</td>
                  <td className="px-6 py-4 text-center">{rp(m.pph)}</td>
                  <td className="px-6 py-4 text-center">{rp(m.netto)}</td>
                  <td className="px-6 py-4 text-center">
                    <button type="button" onClick={() => setPilih(m)}
                      className="px-4 py-2 rounded-lg border border-slate-300 font-bold hover:bg-slate-50">
                      Lihat Detail
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          {tampil.minggu.length > 0 && (
            <tfoot className="bg-[#F8FAFC] border-t border-slate-200 font-bold text-slate-900">
              <tr>
                <td className="px-6 py-4 text-center" colSpan="4">Total {t.jumlahMinggu} minggu (PPh {data.pphPersen}%)</td>
                <td className="px-6 py-4 text-center">{rp(t.bruto)}</td>
                <td className="px-6 py-4 text-center">{rp(t.pph)}</td>
                <td className="px-6 py-4 text-center">{rp(t.netto)}</td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {pilih && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-2" onClick={() => setPilih(null)}>
          <div className="bg-white rounded-2xl shadow-xl w-[97vw] max-w-[1900px] h-[94vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between">
              <div>
                <h3 className="text-[18px] font-extrabold text-slate-900">{pilih.label}</h3>
                <p className="text-[13px] text-slate-500 font-medium">
                  {tgl(pilih.tglAwal)} – {tgl(pilih.tglAkhir)} · {sks(pilih.totalSks)} SKS (beban lebih {sks(bebanLebih(pilih))}; wajib {sks(pilih.sksWajib)}, 100% {sks(pilih.sks100)}, 50% {sks(pilih.sks50)}, tidak dibayar {sks(pilih.sksTidakDibayar)})
                </p>
              </div>
              <button type="button" onClick={() => setPilih(null)} className="text-slate-500 text-[18px]">✕</button>
            </div>
            <div className="overflow-auto flex-1">
              <table className="w-full text-[15px]">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-700">
                  <tr>
                    {['Mata Kuliah', 'Kelas', 'SKS', 'Status', 'Rincian SKS', 'Tarif', 'Honor', 'Jadwal'].map((h) => (
                      <th key={h} className="px-5 py-4 font-bold text-left">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="text-slate-700 font-medium align-top">
                  {pilih.kelas.map((k, i) => (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="px-5 py-4 min-w-[300px]">
                        <div className="font-bold text-black text-[16px]">{k.mataKuliah}</div>
                        <div className="text-[12px] text-slate-500">{[k.jurusan, k.prodi].filter(Boolean).join(' · ')}{k.jenisKelas ? ` · ${k.jenisKelas}` : ''}</div>
                      </td>
                      <td className="px-5 py-4">{k.kelas}</td>
                      <td className="px-5 py-4">{sks(k.sks)}</td>
                      <td className="px-5 py-4">
                        <Lencana teks={k.status} />
                        {k.statusSister && (
                          <div className={`mt-1 text-[12px] font-bold ${k.beda ? 'text-amber-700' : 'text-slate-500'}`}>
                            SISTER: {k.statusSister}{k.beda && k.statusAcademia ? ` (Academia: ${k.statusAcademia})` : ''}
                          </div>
                        )}
                        {k.bandingCatatan && <div className="mt-1 text-[11.5px] text-amber-700 max-w-[220px]">{k.bandingCatatan}</div>}
                      </td>
                      <td className="px-5 py-4 text-[13px] whitespace-nowrap">
                        wajib {sks(k.sksWajib)} · 100% {sks(k.sks100)} · 50% {sks(k.sks50)} · tdk dibayar {sks(k.sksTidakDibayar)}
                      </td>
                      <td className="px-5 py-4 whitespace-nowrap">{rp(k.tarif)}</td>
                      <td className="px-5 py-4 whitespace-nowrap">
                        <div className="font-bold text-black">{rp(k.honor)}</div>
                        {k.catatan && <div className="text-[12px] text-amber-700">{k.catatan}</div>}
                      </td>
                      <td className="px-5 py-4 text-[14px] min-w-[260px]">
                        {k.sesi.map((s, j) => (
                          <div key={j} className="mb-1.5 last:mb-0">
                            <div className="flex gap-4">
                              <span className="font-bold text-slate-800">{tgl(s.tanggal)}</span>
                              <span>{s.jam || '-'}</span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2">
                              {s.metode && <span className="text-[11px] uppercase tracking-wide text-slate-500">{s.metode}</span>}
                              <BadgeRealisasi status={s.status} />
                            </div>
                          </div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-between text-[14px] font-bold text-slate-900">
              <span>Bruto {rp(pilih.bruto)}</span>
              <span>PPh {rp(pilih.pph)}</span>
              <span>Netto {rp(pilih.netto)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}