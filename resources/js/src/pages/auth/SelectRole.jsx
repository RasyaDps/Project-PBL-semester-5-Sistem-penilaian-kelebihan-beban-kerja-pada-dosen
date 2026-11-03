import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';
import { ROLE_CONFIG, ROLE_ORDER, rolePath } from '../../Roles';

export default function SelectRole() {
  const navigate = useNavigate();

  const [roles, setRoles] = useState([]);       // role milik akun yang login
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(''); // role yang sedang diproses
  const [error, setError] = useState('');

  // Ambil daftar role akun yang sedang login
  useEffect(() => {
    api('/me')
      .then(({ user }) => {
        // Hanya satu role dan sudah aktif (diset saat login) -> langsung masuk
        if (user.roles.length === 1 && user.role_aktif) {
          navigate(rolePath(user.role_aktif), { replace: true });
          return;
        }
        setRoles(ROLE_ORDER.filter((r) => user.roles.includes(r)));
      })
      .catch((err) => {
        // Belum login -> kembali ke halaman login
        if (err.status === 401) navigate('/login', { replace: true });
        else setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  // Simpan role pilihan ke sesi, lalu masuk ke dashboard-nya
  const pilihRole = async (namaRole) => {
    setError('');
    setSubmitting(namaRole);
    try {
      await api('/select-role', { method: 'POST', body: { role: namaRole } });
      navigate(rolePath(namaRole));
    } catch (err) {
      setError(err.message);
      setSubmitting('');
    }
  };

  return (
    <div className="min-h-screen w-full flex justify-center items-center bg-gradient-to-br from-[#689ec9] to-[#c7dbe8] p-4 font-sans relative">

      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-[500px] relative overflow-hidden min-h-[650px] flex flex-col">

        <div className="px-10 py-10 flex-1 z-10 flex flex-col justify-center">
          {/* Logo Top */}
          <div className="flex flex-col items-center mb-6">
            <img
              src="/images/logo_integrasia.png"
              alt="Logo SI"
              className="h-20 mb-3 object-contain transform scale-150"
            />
            <h2 className="text-[20px] font-extrabold tracking-widest text-slate-900 mt-3">SPIRIT INTEGRASIA</h2>
          </div>

          <div className="text-center mb-6">
            <h1 className="text-[26px] font-extrabold text-slate-900 mb-1 tracking-tight">Selamat Datang</h1>
            <p className="text-[14px] text-slate-500 font-medium">Silahkan pilih role untuk melanjutkan</p>
          </div>

          {/* Pesan error */}
          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 text-[14px] font-medium rounded-xl px-4 py-3 mb-3">
              {error}
            </div>
          )}

          <div className="flex flex-col gap-3">
            {loading && (
              <p className="text-center text-slate-500 text-[14px] font-medium">Memuat role...</p>
            )}

            {!loading && !error && roles.length === 0 && (
              <p className="text-center text-slate-500 text-[14px] font-medium">
                Akun ini belum memiliki role. Hubungi Super Admin.
              </p>
            )}

            {/* Hanya role yang dimiliki akun yang ditampilkan */}
            {roles.map((namaRole) => {
              const cfg = ROLE_CONFIG[namaRole];
              return (
                <button
                  key={namaRole}
                  type="button"
                  onClick={() => pilihRole(namaRole)}
                  disabled={submitting !== ''}
                  className={`w-full text-left flex items-center gap-4 p-3 border-2 border-slate-200 rounded-2xl ${cfg.card} hover:shadow-md transition-all group bg-white relative z-10 disabled:opacity-60 disabled:cursor-not-allowed`}
                >
                  <div className={`w-12 h-12 rounded-xl ${cfg.iconBox} flex items-center justify-center group-hover:scale-110 transition-transform shrink-0`}>
                    <i className={`fa-solid ${cfg.icon} text-xl`}></i>
                  </div>
                  <div className="flex flex-col">
                    <span className="font-bold text-[16px] text-slate-800 leading-tight">{namaRole}</span>
                    <span className="text-[12px] text-slate-500 font-medium">
                      {submitting === namaRole ? 'Memproses...' : cfg.desc}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Siluet Gedung Bawah */}
        <div className="absolute bottom-0 left-0 w-full z-0 opacity-30 pointer-events-none">
          <img src="/images/city.png" alt="City" className="w-full h-auto object-cover object-bottom" />
        </div>
      </div>

    </div>
  );
}