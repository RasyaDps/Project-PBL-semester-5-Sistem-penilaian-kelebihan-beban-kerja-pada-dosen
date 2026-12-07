import { useState, useEffect } from 'react';
import { honorApi } from '../../honorApi';
import { tarifHonorApi } from '../../tarifHonorApi';
import { useSinkronisasi } from './useSinkronisasi';
import PanelSinkronisasi from './PanelSinkronisasi';
import { useSinkronAcademia } from '../../useSinkronAcademia';
import PanelSinkronAcademia from './PanelSinkronAcademia';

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

export default function DashboardAdminInput() {
  // Riwayat sinkronisasi dari database
  const [syncLogs, setSyncLogs] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [jumlahTarif, setJumlahTarif] = useState(null);

  const muatRiwayat = () => honorApi.riwayat().then(setSyncLogs).catch(() => {});

  const { semester, smt, setSmt, labelSmt, pesanError, berjalan: isSyncing, progres, hasil, mulai, batalkan } =
    useSinkronisasi({ onSelesai: muatRiwayat });

  // Sinkronisasi Academia (distribusi SKS): periode dipakai bersama dengan SISTER
  const academia = useSinkronAcademia({ smt, labelSmt, onSelesai: muatRiwayat });
  const sibuk = isSyncing || academia.berjalan;

  useEffect(() => {
    muatRiwayat();
    tarifHonorApi
      .daftar()
      .then((d) => setJumlahTarif(d.filter((t) => !t.kedaluwarsa).length))
      .catch(() => setJumlahTarif(null));
  }, []);

  return (
    <div className="flex-1 w-full bg-[#f8fafc] font-sans p-8 relative">
      <div className="w-full">
        
        {/* Header Judul & Tombol-Tombol Aksi */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
          <div>
            <h1 className="text-[28px] font-extrabold text-[#0F172A] mb-2">Dashboard Pengelolaan Data</h1>
            <p className="text-[15px] text-slate-500 font-medium">Overview data referensi tarif honorarium dan dokumen peraturan (Perdir).</p>
          </div>
          
          {/* Area Tombol */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Pemilih Periode Tahun Pelajaran */}
            <div className="flex items-center bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm">
              <i className="fa-regular fa-calendar text-slate-400 mr-2.5 text-[14px]"></i>
              <select
                value={smt}
                onChange={(e) => setSmt(e.target.value)}
                disabled={sibuk}
                className="bg-transparent text-[14px] font-bold text-slate-700 focus:outline-none cursor-pointer"
              >
                {semester.map((x) => (
                  <option key={x.kode} value={x.kode}>
                    {x.label} ({x.kode})
                  </option>
                ))}
              </select>
            </div>

            {/* Tombol Riwayat (Secondary) */}
            <button 
              onClick={() => { muatRiwayat(); setIsModalOpen(true); }}
              className="flex items-center gap-2 px-5 py-3 rounded-xl font-bold text-[14px] bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-all shadow-sm active:scale-95"
            >
              <i className="fa-solid fa-clock-rotate-left"></i>
              Riwayat
            </button>

            {/* Tombol Sinkronisasi SISTER (Primary Biru Solid) */}
            <button 
              onClick={mulai}
              disabled={sibuk}
              className={`flex items-center gap-2.5 px-6 py-3 rounded-xl font-bold text-[14px] transition-all duration-200 shadow-md active:scale-95 ${
                sibuk 
                  ? 'bg-slate-300 text-white cursor-not-allowed' 
                  : 'bg-[#1687F5] hover:bg-blue-600 text-white shadow-blue-500/20'
              }`}
            >
              <i className={`fa-solid fa-rotate ${isSyncing ? 'animate-spin' : ''}`}></i>
              {isSyncing ? 'Menarik Data SISTER...' : 'Sinkronisasi SISTER (Non-Pengajaran)'}
            </button>

            {/* Tombol Sinkronisasi Academia (distribusi SKS) */}
            <button 
              onClick={academia.mulai}
              disabled={sibuk}
              className={`flex items-center gap-2.5 px-6 py-3 rounded-xl font-bold text-[14px] transition-all duration-200 shadow-md active:scale-95 ${
                sibuk 
                  ? 'bg-slate-300 text-white cursor-not-allowed' 
                  : 'bg-[#7C3AED] hover:bg-violet-700 text-white shadow-violet-500/20'
              }`}
            >
              <i className={`fa-solid fa-rotate ${academia.berjalan ? 'animate-spin' : ''}`}></i>
              {academia.berjalan ? 'Menarik Data Academia...' : 'Sinkronisasi Academia'}
            </button>
          </div>
        </div>
        
        {pesanError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{pesanError}</div>
        )}
        {academia.pesanError && (
          <div className="mb-6 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">{academia.pesanError}</div>
        )}
        <PanelSinkronAcademia berjalan={academia.berjalan} progres={academia.progres} hasil={academia.hasil} labelSmt={labelSmt} onBatal={academia.batalkan} />
        <PanelSinkronisasi berjalan={isSyncing} progres={progres} hasil={hasil} labelSmt={labelSmt} onBatal={batalkan} />

        {/* Card Statistik Admin Input */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-[800px]">
          
          <div className="bg-white rounded-[20px] p-6 flex items-center gap-5 border border-slate-200 shadow-sm transition-transform hover:-translate-y-1 hover:shadow-md cursor-default">
            <div className="w-[60px] h-[60px] rounded-2xl bg-[#EFF6FF] flex items-center justify-center shrink-0">
              <i className="fa-solid fa-tags text-[#2563EB] text-[26px] transform -rotate-90"></i>
            </div>
            <div>
              <div className="text-[26px] font-extrabold text-[#0F172A] leading-none mb-1.5">{jumlahTarif ?? '-'}</div>
              <div className="text-[15px] text-slate-500 font-medium">Total Baris Tarif Aktif</div>
            </div>
          </div>

          <div className="bg-white rounded-[20px] p-6 flex items-center gap-5 border border-slate-200 shadow-sm transition-transform hover:-translate-y-1 hover:shadow-md cursor-default">
            <div className="w-[60px] h-[60px] rounded-2xl bg-[#ECFDF5] flex items-center justify-center shrink-0">
              <i className="fa-solid fa-file-shield text-[#10B981] text-[26px]"></i>
            </div>
            <div>
              <div className="text-[26px] font-extrabold text-[#0F172A] leading-none mb-1.5">SK-2026/01</div>
              <div className="text-[15px] text-slate-500 font-medium">Perdir Aktif Saat Ini</div>
            </div>
          </div>

        </div>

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