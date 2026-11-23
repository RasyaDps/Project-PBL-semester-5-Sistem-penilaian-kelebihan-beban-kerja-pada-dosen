import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { authApi } from '../../AuthApi';
import { simpanSesi, perbaruiUser, sudahLogin, tujuanSetelahLogin } from '../../Auth';

// Login SSO belum bisa dipakai. Ubah SSO_AKTIF menjadi true dan isi SSO_URL (route SSO di Laravel) bila sudah siap.
const SSO_AKTIF = false;
const SSO_URL = '/sso/login';

export default function Login() {
  const navigate = useNavigate();

  // State untuk mengontrol apakah password tampil atau tidak
  const [showPassword, setShowPassword] = useState(false);
  const [nip, setNip] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [pesanError, setPesanError] = useState('');

  // Sudah punya sesi: pastikan masih berlaku di server, lalu langsung diteruskan
  useEffect(() => {
    if (!sudahLogin()) return undefined;
    let batal = false;
    authApi
      .me()
      .then((user) => {
        if (batal) return;
        perbaruiUser(user);
        const tujuan = tujuanSetelahLogin(user);
        if (tujuan) navigate(tujuan, { replace: true });
      })
      .catch(() => {});
    return () => {
      batal = true;
    };
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (loading) return;
    setPesanError('');
    setLoading(true);
    try {
      const { token, user } = await authApi.login(nip.trim(), password);
      simpanSesi({ token, user });
      const tujuan = tujuanSetelahLogin(user);
      if (!tujuan) {
        setPesanError('Role akun ini belum memiliki halaman. Hubungi administrator.');
        return;
      }
      navigate(tujuan, { replace: true });
    } catch (err) {
      setPesanError(err.errors?.nip?.[0] || err.errors?.password?.[0] || err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSso = () => {
    if (SSO_AKTIF) window.location.href = SSO_URL;
  };

  return (
    <div className="min-h-screen w-full flex justify-center items-center bg-gradient-to-br from-[#689ec9] to-[#c7dbe8] p-4 font-sans relative">
      
      {/* Card Login */}
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-[500px] relative overflow-hidden min-h-[650px] flex flex-col">
        
        <div className="p-12 flex-1 z-10 flex flex-col justify-center">
          {/* Logo Tengah - Path update ke images/ */}
          <div className="flex justify-center mb-8">
            <div className="w-[80px] h-[80px] flex items-center justify-center">
                <img src="images/toga.png" alt="Logo SSO" className="w-full" />
            </div>
          </div>
          
          <h2 className="text-center text-[30px] font-extrabold text-slate-900 mb-8 tracking-tight">Login</h2>

          {pesanError && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 text-red-600 text-[14px] font-medium px-4 py-3">
              {pesanError}
            </div>
          )}
          
          <form onSubmit={handleLogin} className="flex flex-col gap-6">
            {/* Input NIP */}
            <div>
              <label className="block text-[15px] font-bold text-slate-800 mb-2">NIP</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <i className="fa-regular fa-id-card text-slate-400 text-lg"></i>
                </div>
                <input 
                  type="text" 
                  inputMode="numeric"
                  autoComplete="username"
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  placeholder="Masukan NIP" 
                  required
                  className="w-full pl-12 pr-4 py-4 border-2 border-slate-200 rounded-xl text-[15px] font-medium text-slate-900 focus:ring-0 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
              </div>
            </div>

            {/* Input Password */}
            <div>
              <label className="block text-[15px] font-bold text-slate-800 mb-2">Password</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <i className="fa-solid fa-lock text-slate-400 text-lg"></i>
                </div>
                
                {/* Tipe input berubah dinamis antara "text" atau "password" berdasarkan state showPassword */}
                <input 
                  type={showPassword ? "text" : "password"} 
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="password" 
                  required
                  className="w-full pl-12 pr-12 py-4 border-2 border-slate-200 rounded-xl text-[15px] font-medium text-slate-900 focus:ring-0 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
                />
                
                {/* Tombol Mata (Bisa di-klik) */}
                <div 
                  className="absolute inset-y-0 right-0 pr-4 flex items-center cursor-pointer group"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {/* Ikonnya berubah otomatis: kalau lagi dilihat (eye-slash), kalau disembunyikan (eye) */}
                  <i className={`fa-regular ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-slate-400 group-hover:text-slate-600 text-lg transition-colors`}></i>
                </div>
              </div>
            </div>

            {/* Tombol Masuk (tanpa SSO: NIP + password dari data pegawai) */}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 bg-[#2b88d8] hover:bg-[#1a6ebd] disabled:opacity-60 disabled:hover:translate-y-0 text-white text-center py-4 rounded-xl font-bold text-[16px] transition-all shadow-lg hover:shadow-xl hover:-translate-y-1"
            >
              {loading ? 'Memproses...' : 'Masuk'}
            </button>

            {/* Pemisah */}
            <div className="flex items-center gap-4">
              <div className="flex-1 h-[1px] bg-slate-200"></div>
              <span className="text-[13px] font-bold text-slate-400">atau</span>
              <div className="flex-1 h-[1px] bg-slate-200"></div>
            </div>

            {/* Tombol SSO */}
            <button
              type="button"
              onClick={handleSso}
              disabled={!SSO_AKTIF}
              title={SSO_AKTIF ? '' : 'Login SSO belum tersedia'}
              className="border-2 border-slate-200 text-slate-700 text-center py-3.5 rounded-xl font-bold text-[15px] transition-all enabled:hover:border-[#2b88d8] enabled:hover:text-[#2b88d8] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <i className="fa-solid fa-shield-halved mr-2"></i>
              Masuk dengan SSO{!SSO_AKTIF && <span className="font-medium text-[13px]"> (belum tersedia)</span>}
            </button>
          </form>
        </div>

        {/* Siluet Gedung Bawah - Path update ke images/ */}
        <div className="absolute bottom-0 left-0 w-full z-0 opacity-60 pointer-events-none">
          <img src="images/city.png" alt="City" className="w-full h-auto object-cover object-bottom" />
        </div>
      </div>
      
    </div>
  );
}