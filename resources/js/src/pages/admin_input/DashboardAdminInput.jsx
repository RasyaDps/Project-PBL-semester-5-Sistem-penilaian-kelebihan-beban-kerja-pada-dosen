import { useState, useEffect } from 'react';
import { honorApi } from '../../HonorApi';
import { tarifHonorApi } from '../../tarifHonorApi';
import { useSinkronisasi } from './UseSinkronisasi';
import PanelSinkronisasi from './PanelSinkronisasi';
import { useSinkronAcademia } from '../../useSinkronAcademia';
import PanelSinkronAcademia from './PanelSinkronAcademia';
import GrafikAdminInput from './GrafikAdminInput';
import { perdirApi } from '../../perdirApi';

const GAYA_STATUS = {
  berhasil: { label: 'Berhasil', ok: true },
  sebagian: { label: 'Sebagian', ok: false, kuning: true },
  gagal: { label: 'Gagal', ok: false },
  dibatalkan: { label: 'Dibatalkan', ok: false, kuning: true },
};

const formatWaktu = (iso) => {
  if (!iso) return '-';
  const d = new Date(String(iso).replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' }) +
    ', ' + d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }).replace('.', ':');
};

function KartuStat({ ikon, warna, latar, nilai, label, sub, putar = false }) {
  return (
    <div className="bg-white rounded-[20px] p-6 flex items-center gap-5 border border-slate-200 shadow-sm transition-transform hover:-translate-y-1 hover:shadow-md cursor-default min-w-0">
      <div className="w-[60px] h-[60px] rounded-2xl flex items-center justify-center shrink-0" style={{ background: latar }}>
        <i className={`fa-solid ${ikon} text-[26px] ${putar ? 'transform -rotate-90' : ''}`} style={{ color: warna }}></i>
      </div>
      <div className="min-w-0">
        <div className="text-[24px] font-extrabold text-[#0F172A] leading-none mb-1.5 truncate" title={String(nilai)}>{nilai}</div>
        <div className="text-[15px] text-slate-500 font-medium">{label}</div>
        {sub && <div className="text-[12.5px] text-slate-400 font-medium mt-0.5 truncate" title={sub}>{sub}</div>}
      </div>
    </div>
  );
}

export default function DashboardAdminInput() {
  // Riwayat sinkronisasi dari database
  const [syncLogs, setSyncLogs] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [jumlahTarif, setJumlahTarif] = useState(null);
  const [tarifKedaluwarsa, setTarifKedaluwarsa] = useState(null);
  const [perdirAktif, setPerdirAktif] = useState(null); // { nomor, judul } atau null bila belum ada
  const [perdirMuat, setPerdirMuat] = useState(true);

  const muatRiwayat = () => honorApi.riwayat().then(setSyncLogs).catch(() => {});

  const { semester, smt, setSmt, labelSmt, pesanError, berjalan: isSyncing, progres, hasil, labelJalan, mulai, batalkan } =
    useSinkronisasi({ onSelesai: muatRiwayat });

  // Sinkronisasi Academia (distribusi SKS): periode dipakai bersama dengan SISTER
  const academia = useSinkronAcademia({ smt, labelSmt, onSelesai: muatRiwayat });
  const sibuk = isSyncing || academia.berjalan;

  useEffect(() => {
    muatRiwayat();
    tarifHonorApi
      .daftar()
      .then((d) => {
        setJumlahTarif(d.filter((t) => !t.kedaluwarsa).length);
        setTarifKedaluwarsa(d.filter((t) => t.kedaluwarsa).length);
      })
      .catch(() => setJumlahTarif(null));
    perdirApi
      .daftar()
      .then((b) => setPerdirAktif((b.data || []).find((x) => x.berlaku) || null))
      .catch(() => setPerdirAktif(null))
      .finally(() => setPerdirMuat(false));
  }, []);

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8 relative">
      <div className="w-full">
        
        {/* Header Judul + Riwayat */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
          <div>
            <h1 className="text-[28px] font-extrabold text-[#0F172A] mb-2">Dashboard Pengelolaan Data</h1>
            <p className="text-[15px] text-slate-500 font-medium">Overview data referensi tarif honorarium dan dokumen peraturan (Perdir).</p>
          </div>

          <button
            onClick={() => { muatRiwayat(); setIsModalOpen(true); }}
            className="flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-[14px] bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all shadow-sm active:scale-95"
          >
            <i className="fa-solid fa-clock-rotate-left"></i>
            Riwayat Sinkronisasi
          </button>
        </div>

        {/* Panel Tarik Data: pilih periode dulu, lalu pilih sumber datanya */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 mb-6 flex flex-col lg:flex-row lg:items-center gap-5">
          <div className="flex items-center gap-4 lg:pr-6 lg:border-r border-slate-200 shrink-0">
            <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
              <i className="fa-regular fa-calendar text-slate-500 text-[18px]"></i>
            </div>
            <div>
              <div className="text-[12px] font-bold text-slate-400 uppercase tracking-wider mb-0.5">Periode yang ditarik</div>
              <select
                value={smt}
                onChange={(e) => setSmt(e.target.value)}
                disabled={sibuk}
                className="bg-transparent text-[15px] font-extrabold text-slate-800 focus:outline-none cursor-pointer -ml-0.5 disabled:opacity-60"
              >
                {semester.map((x) => (
                  <option key={x.kode} value={x.kode}>
                    {x.label} ({x.kode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
            <button
              onClick={mulai}
              disabled={sibuk}
              className={`flex items-center gap-3.5 px-5 py-3.5 rounded-xl text-left transition-all duration-200 shadow-sm active:scale-[0.98] ${
                sibuk ? 'bg-slate-300 text-white cursor-not-allowed' : 'bg-[#1687F5] hover:bg-blue-600 text-white'
              }`}
            >
              <i className={`fa-solid fa-rotate text-[18px] ${isSyncing ? 'animate-spin' : ''}`}></i>
              <span className="min-w-0">
                <span className="block font-bold text-[14px] leading-tight">{isSyncing ? 'Menarik Data SISTER...' : 'Sinkronisasi SISTER'}</span>
                <span className="block text-[12px] font-medium opacity-80 mt-0.5">Honor non-pengajaran dan penunjang</span>
              </span>
            </button>

            <button
              onClick={academia.mulai}
              disabled={sibuk}
              className={`flex items-center gap-3.5 px-5 py-3.5 rounded-xl text-left transition-all duration-200 shadow-sm active:scale-[0.98] ${
                sibuk ? 'bg-slate-300 text-white cursor-not-allowed' : 'bg-[#7C3AED] hover:bg-violet-700 text-white'
              }`}
            >
              <i className={`fa-solid fa-rotate text-[18px] ${academia.berjalan ? 'animate-spin' : ''}`}></i>
              <span className="min-w-0">
                <span className="block font-bold text-[14px] leading-tight">{academia.berjalan ? 'Menarik Data Academia...' : 'Sinkronisasi Academia'}</span>
                <span className="block text-[12px] font-medium opacity-80 mt-0.5">Distribusi SKS dan kelas</span>
              </span>
            </button>
          </div>
        </div>

        {pesanError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
        )}
        {academia.pesanError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{academia.pesanError}</div>
        )}
        <PanelSinkronAcademia berjalan={academia.berjalan} progres={academia.progres} hasil={academia.hasil} labelSmt={academia.labelJalan || labelSmt} onBatal={academia.batalkan} />
        <PanelSinkronisasi berjalan={isSyncing} progres={progres} hasil={hasil} labelSmt={labelJalan || labelSmt} onBatal={batalkan} />

        {/* Card Statistik Admin Input */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-6 w-full">
          <KartuStat ikon="fa-tags" warna="#2563EB" latar="#EFF6FF" putar nilai={jumlahTarif ?? '-'} label="Total Baris Tarif Aktif" />
          <KartuStat
            ikon="fa-hourglass-end"
            warna="#D97706"
            latar="#FFFBEB"
            nilai={tarifKedaluwarsa ?? '-'}
            label="Tarif Kedaluwarsa"
            sub={tarifKedaluwarsa > 0 ? 'Perlu diperbarui di Master Data' : null}
          />
          <KartuStat
            ikon="fa-file-shield"
            warna="#10B981"
            latar="#ECFDF5"
            nilai={perdirMuat ? '-' : perdirAktif ? perdirAktif.nomor : 'Belum ada'}
            label="Perdir Aktif Saat Ini"
            sub={perdirAktif ? perdirAktif.judul : null}
          />
          <KartuStat
            ikon="fa-rotate"
            warna="#7C3AED"
            latar="#F5F3FF"
            nilai={syncLogs[0] ? (GAYA_STATUS[syncLogs[0].status] || GAYA_STATUS.gagal).label : '-'}
            label="Sinkronisasi Terakhir"
            sub={syncLogs[0] ? `${syncLogs[0].sumber === 'academia' ? 'Academia' : 'SISTER'}, ${formatWaktu(syncLogs[0].waktu)}` : 'Belum pernah sinkronisasi'}
          />
        </div>

        {/* Grafik: sebaran tarif dan hasil sinkronisasi */}
        <GrafikAdminInput riwayat={syncLogs} />

      </div>

      {/* =========================================
          MODAL LOG RIWAYAT SINKRONISASI
      ========================================= */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div 
            className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm transition-opacity"
            onClick={() => setIsModalOpen(false)}
          ></div>
          
          <div className="bg-white rounded-[24px] shadow-2xl w-full max-w-[500px] relative z-10 overflow-hidden flex flex-col max-h-[85vh]">
            
            {/* Header Modal */}
            <div className="px-8 py-6 border-b border-slate-100 flex justify-between items-center bg-white shrink-0">
              <div>
                <h2 className="text-[20px] font-extrabold text-slate-800">Riwayat Sinkronisasi</h2>
                <p className="text-[14px] text-slate-500 font-medium mt-1">Catatan pembaruan data dari server SISTER dan Academia.</p>
              </div>
              <button 
                onClick={() => setIsModalOpen(false)}
                className="w-10 h-10 rounded-full flex items-center justify-center bg-slate-50 text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors"
              >
                <i className="fa-solid fa-xmark text-lg"></i>
              </button>
            </div>

            {/* Isi Log */}
            <div className="p-8 overflow-y-auto flex-1 bg-slate-50">
              {syncLogs.length === 0 ? (
                <div className="text-center text-slate-400 py-10">
                  <i className="fa-regular fa-folder-open text-4xl mb-3"></i>
                  <p className="font-bold text-[15px]">Belum ada riwayat</p>
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {syncLogs.map((row) => {
                    const g = GAYA_STATUS[row.status] || GAYA_STATUS.gagal;
                    const log = {
                      id: row.id,
                      date: formatWaktu(row.waktu),
                      status: g.ok ? 'Berhasil' : 'Gagal',
                      label: g.label,
                      kuning: g.kuning,
                      message: `[${row.sumber === 'academia' ? 'Academia' : 'SISTER'}] ${row.periode}: ${row.pesan || ''}`,
                    };
                    return (
                    <div key={log.id} className="bg-white border border-slate-200 rounded-xl p-5 shadow-sm flex gap-4 items-start">
                      
                      {/* Icon Dinamis (Biru untuk Berhasil, Merah untuk Gagal) */}
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                        log.status === "Berhasil" ? 'bg-blue-50 text-[#1687F5]' : 'bg-red-50 text-red-500'
                      }`}>
                        <i className={`fa-solid ${
                          log.status === "Berhasil" ? 'fa-cloud-arrow-down' : 'fa-circle-exclamation'
                        } text-[16px]`}></i>
                      </div>

                      <div className="flex-1">
                        <div className="flex justify-between items-center mb-1">
                          <h4 className="font-bold text-slate-800 text-[15px]">{log.date}</h4>
                          
                          {/* Badge Dinamis (Hijau untuk Berhasil, Merah untuk Gagal) */}
                          <span className={`inline-flex px-2.5 py-1 rounded-full border text-[11px] font-bold ${
                            log.status === "Berhasil" 
                              ? 'border-green-200 bg-green-50 text-green-700' 
                              : log.kuning
                              ? 'border-amber-200 bg-amber-50 text-amber-700'
                              : 'border-red-200 bg-red-50 text-red-600'
                          }`}>
                            {log.label}
                          </span>
                        </div>
                        
                        {/* Pesan Keterangan */}
                        <p className={`text-[13px] font-medium ${
                          log.status === "Berhasil" ? 'text-slate-500' : log.kuning ? 'text-amber-600' : 'text-red-500'
                        }`}>
                          {log.message}
                        </p>
                      </div>

                    </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

    </div>
  );
}