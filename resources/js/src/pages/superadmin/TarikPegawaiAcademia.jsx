import { useRef, useState } from 'react';
import { pegawaiApi } from '../../pegawaiApi';

const LABEL = { baru: 'Baru', diperbarui: 'Diperbarui', tetap: 'Tidak berubah', dilewati: 'Dilewati', gagal: 'Gagal' };

// Tombol "Tarik Semua Dosen dari Academia": ambil daftar halaman 1..N (limit 100), lalu detail tiap id_sdm,
// cocokkan dengan DB (tambah yang baru, perbarui yang berubah). Akun baru dibuat tanpa password dan role bawaan Dosen.
export default function TarikPegawaiAcademia({ onSelesai }) {
  const [buka, setBuka] = useState(false);
  const [jalan, setJalan] = useState(false);
  const [fase, setFase] = useState('');
  const [selesai, setSelesai] = useState(0);
  const [total, setTotal] = useState(0);
  const [hitung, setHitung] = useState({ baru: 0, diperbarui: 0, tetap: 0, dilewati: 0, gagal: 0 });
  const [catatan, setCatatan] = useState([]); // perubahan & kegagalan
  const [galat, setGalat] = useState('');
  const [hanyaDosen, setHanyaDosen] = useState(false);
  const batal = useRef(false);

  const mulai = async () => {
    batal.current = false;
    setJalan(true); setGalat(''); setCatatan([]); setSelesai(0); setTotal(0);
    setHitung({ baru: 0, diperbarui: 0, tetap: 0, dilewati: 0, gagal: 0 });
    const h = { baru: 0, diperbarui: 0, tetap: 0, dilewati: 0, gagal: 0 };
    const log = [];
    try {
      // 1) kumpulkan daftar id_sdm dari semua halaman
      const daftar = new Map();
      let maks = 14;
      for (let p = 1; p <= maks; p++) {
        if (batal.current) break;
        setFase(`Mengambil daftar pegawai, halaman ${p} dari ${maks}…`);
        const r = await pegawaiApi.academiaHalaman(p);
        maks = r.halamanMaks;
        if (!r.data.length) break;
        r.data.forEach((x) => daftar.set(x.idSdm, x));
      }
      const semua = [...daftar.values()];
      setTotal(semua.length);
      // 2) detail per pegawai
      for (let i = 0; i < semua.length; i++) {
        if (batal.current) break;
        const x = semua[i];
        setFase(`Mencocokkan ${x.nama || x.idSdm} (${i + 1}/${semua.length})`);
        let hasil;
        try {
          hasil = await pegawaiApi.academiaProses(x.idSdm, hanyaDosen);
        } catch (e) {
          hasil = { hasil: 'gagal', nip: x.nip, nama: x.nama, perubahan: [], pesan: e.message };
        }
        h[hasil.hasil] = (h[hasil.hasil] || 0) + 1;
        if (hasil.hasil === 'baru' && hasil.detail) {
          const t = hasil.detail;
          log.push(`BARU ${hasil.nama} (${hasil.nip}): ${[t.jabfung, t.golongan, t.prodi, t.level || t.jabatan].filter(Boolean).join(' · ') || 'tanpa detail jabatan'}`);
        }
        if (hasil.hasil === 'diperbarui') log.push(`${hasil.nama} (${hasil.nip}): ${hasil.perubahan.join('; ')}`);
        if (hasil.hasil === 'gagal' || hasil.hasil === 'dilewati') log.push(`${hasil.nama || x.nama || x.idSdm}: ${hasil.pesan || LABEL[hasil.hasil]}`);
        setSelesai(i + 1);
        setHitung({ ...h });
      }
      setCatatan(log);
      setFase(batal.current ? 'Dihentikan.' : 'Selesai.');
    } catch (e) {
      setGalat(e.message || 'Penarikan gagal.');
      setFase('');
    } finally {
      setJalan(false);
      if (onSelesai) onSelesai();
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setBuka(true)}
        className="bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 px-5 py-2.5 rounded-lg font-bold text-[14px] flex items-center gap-2 shadow-sm transition-all active:scale-95"
      >
        <i className="fa-solid fa-cloud-arrow-down"></i>
        Tarik Semua Dosen
      </button>

      {buka && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-2xl max-h-[85vh] flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-[18px] font-extrabold text-slate-900">Tarik Pegawai dari Academia</h2>
              <button type="button" disabled={jalan} onClick={() => setBuka(false)} className="text-slate-500 disabled:opacity-40">✕</button>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-[14px]">
              <p className="text-slate-600">
                Menarik daftar pegawai (halaman 1–14, 100 per halaman) lalu detail tiap orang, lalu mencocokkan dengan data di sistem: yang baru
                ditambahkan, yang berubah diperbarui. Akun baru dibuat tanpa password dan role bawaan Dosen.
              </p>
              <label className="flex items-center gap-2 font-medium text-slate-800">
                <input type="checkbox" checked={hanyaDosen} disabled={jalan} onChange={(e) => setHanyaDosen(e.target.checked)} />
                Lewati tenaga kependidikan (hanya simpan kategori Pendidik)
              </label>
              {galat && <div className="rounded-lg border border-red-200 bg-red-50 text-red-600 px-3 py-2">{galat}</div>}
              {(jalan || selesai > 0 || fase) && (
                <div>
                  <div className="text-slate-700 font-medium mb-1">{fase}</div>
                  <div className="h-2 rounded bg-slate-100 overflow-hidden">
                    <div className="h-full bg-[#1687F5]" style={{ width: total ? `${Math.round((selesai / total) * 100)}%` : '0%' }} />
                  </div>
                  <div className="mt-2 grid grid-cols-5 gap-2 text-center">
                    {Object.keys(LABEL).map((k) => (
                      <div key={k} className="rounded-lg bg-slate-50 border border-slate-200 py-2">
                        <div className="text-[18px] font-extrabold">{hitung[k]}</div>
                        <div className="text-[11px] text-slate-500">{LABEL[k]}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {catatan.length > 0 && (
                <div>
                  <div className="font-bold mb-1">Rincian perubahan dan masalah</div>
                  <ul className="list-disc pl-5 space-y-1 text-slate-700 max-h-56 overflow-y-auto">
                    {catatan.map((c, i) => <li key={i}>{c}</li>)}
                  </ul>
                </div>
              )}
            </div>
            <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-3">
              {jalan ? (
                <button type="button" onClick={() => { batal.current = true; }} className="px-4 py-2 rounded-lg border border-slate-300 font-bold">Hentikan</button>
              ) : (
                <>
                  <button type="button" onClick={() => setBuka(false)} className="px-4 py-2 rounded-lg border border-slate-300 font-bold">Tutup</button>
                  <button type="button" onClick={mulai} className="px-4 py-2 rounded-lg bg-[#1687F5] text-white font-bold">
                    {selesai > 0 ? 'Tarik Ulang' : 'Mulai Tarik'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}