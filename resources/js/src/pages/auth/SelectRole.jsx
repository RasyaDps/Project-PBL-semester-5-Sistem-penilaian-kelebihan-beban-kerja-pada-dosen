import { Navigate, useNavigate } from 'react-router-dom';
import { authApi } from '../../AuthApi';
import { getUser, getRoles, sudahLogin, setActiveRole, pathDashboard, hapusSesi, kanonik } from '../../Auth';

// Tampilan tiap role (class ditulis lengkap agar terbaca Tailwind)
const TEMA = {
  Pimpinan: {
    ikon: 'fa-user-tie',
    ket: 'Masuk sebagai pimpinan',
    hover: 'hover:border-[#d9447e]',
    kotak: 'bg-[#fce7f3] text-[#be185d]',
  },
  Keuangan: {
    ikon: 'fa-wallet',
    ket: 'Verifikasi data honorarium',
    hover: 'hover:border-emerald-500',
    kotak: 'bg-emerald-50 text-emerald-600',
  },
  'Super Admin': {
    ikon: 'fa-user-shield',
    ket: 'Kendali penuh sistem',
    hover: 'hover:border-purple-500',
    kotak: 'bg-purple-50 text-purple-600',
  },
  'Admin Input': {
    ikon: 'fa-user-pen',
    ket: 'Pengelolaan data master & SKS',
    hover: 'hover:border-orange-500',
    kotak: 'bg-orange-50 text-orange-600',
  },
  Dosen: {
    ikon: 'fa-chalkboard-user',
    ket: 'Masuk sebagai pengajar',
    hover: 'hover:border-slate-800',
    kotak: 'bg-slate-100 text-slate-700',
  },
};
const TEMA_UMUM = { ikon: 'fa-user', ket: '', hover: 'hover:border-slate-800', kotak: 'bg-slate-100 text-slate-700' };

export default function SelectRole() {
  const navigate = useNavigate();

  if (!sudahLogin()) return <Navigate to="/login" replace />;

  const roles = getRoles();
  // Hanya satu role: tidak perlu memilih
  if (roles.length === 1 && pathDashboard(roles[0])) {
    setActiveRole(roles[0]);
    return <Navigate to={pathDashboard(roles[0])} replace />;
  }

  const pilih = (role) => {
    const path = pathDashboard(role);
    if (!path) return;
    setActiveRole(role);
    navigate(path);
  };

  const keluar = async () => {
    const urlCas = await authApi.logout();
    hapusSesi();
    if (urlCas) {
      window.location.href = urlCas; // akhiri sesi CAS, lalu CAS kembali ke halaman login
      return;
    }
    navigate('/landing', { replace: true });
  };

  return (
    <div className="min-h-screen w-full flex justify-center items-center bg-gradient-to-br from-[#689ec9] to-[#c7dbe8] p-4 font-sans relative">
      
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-[500px] relative overflow-hidden min-h-[650px] flex flex-col">
        
        <div className="px-10 py-10 flex-1 z-10 flex flex-col justify-center">
          {/* Logo Top */}
          <div className="flex flex-col items-center mb-6">
            <img 
              src="images/logo_integrasia.png" 
              alt="Logo SI" 
              className="h-20 mb-3 object-contain transform scale-150" 
            />
            <h2 className="text-[20px] font-extrabold tracking-widest text-slate-900 mt-3">SPIRIT INTEGRASIA</h2>
          </div>
          
          <div className="text-center mb-6">
            <h1 className="text-[26px] font-extrabold text-slate-900 mb-1 tracking-tight">Selamat Datang</h1>
            {getUser()?.nama && <p className="text-[15px] font-bold text-slate-700">{getUser().nama}</p>}
            <p className="text-[14px] text-slate-500 font-medium">Silahkan pilih role untuk melanjutkan</p>
          </div>
          
          <div className="flex flex-col gap-3">
            {roles.map((role) => {
              const t = TEMA[kanonik(role)] || TEMA_UMUM;
              const bisa = Boolean(pathDashboard(role));
              return (
                <button
                  key={role}
                  type="button"
                  onClick={() => pilih(role)}
                  disabled={!bisa}
                  className={`flex items-center gap-4 p-3 border-2 border-slate-200 rounded-2xl ${t.hover} hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed transition-all group bg-white relative z-10 text-left w-full`}
                >
                  <div className={`w-12 h-12 rounded-xl ${t.kotak} flex items-center justify-center group-hover:scale-110 transition-transform shrink-0`}>
                    <i className={`fa-solid ${t.ikon} text-xl`}></i>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-[16px] text-slate-800 leading-tight">{role}</span>
                    <span className="text-[12px] text-slate-500 font-medium">{bisa ? t.ket : 'Halaman belum tersedia'}</span>
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={keluar}
            className="mt-6 text-[13px] font-bold text-slate-500 hover:text-slate-800 transition-colors relative z-10"
          >
            Bukan Anda? Keluar
          </button>
        </div>

        {/* Siluet Gedung Bawah */}
        <div className="absolute bottom-0 left-0 w-full z-0 opacity-30 pointer-events-none">
          <img src="images/city.png" alt="City" className="w-full h-auto object-cover object-bottom" />
        </div>
      </div>
      
    </div>
  );
}