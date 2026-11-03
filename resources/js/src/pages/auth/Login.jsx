import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api';
import { rolePath } from '../../Roles';

// "Login Dummy" hanya ada saat development (npm run dev). Di build produksi hanya SSO.
const ADA_DUMMY = import.meta.env.DEV;

const KONFIG = {
  lokal: { judul: 'Login Dummy', label: 'NIP', placeholder: 'Masukkan NIP' },
  sso: { judul: 'Login SSO', label: 'Username SSO', placeholder: 'Username akun SSO PNJ' },
};

// Form login. Dipakai untuk kedua mode, tiap mode punya state sendiri
// (key={mode} di pemanggilnya membuat form dibuat ulang saat mode berganti).
function FormLogin({ mode }) {
  const navigate = useNavigate();
  const cfg = KONFIG[mode];

  // State untuk mengontrol apakah password tampil atau tidak
  const [showPassword, setShowPassword] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { user } = await api('/login', {
        method: 'POST',
        body: { mode, username, password },
      });

      // Satu role -> langsung ke dashboard, lebih dari satu -> pilih role dulu
      navigate(user.role_aktif ? rolePath(user.role_aktif) : '/select-role');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6">
      {/* Pesan error dari server */}
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-[14px] font-medium rounded-xl px-4 py-3">
          {error}
        </div>
      )}

      {/* Input Username */}
      <div>
        <label className="block text-[15px] font-bold text-slate-800 mb-2">{cfg.label}</label>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
            <i className="fa-regular fa-user text-slate-400 text-lg"></i>
          </div>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder={cfg.placeholder}
            autoComplete="username"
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
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="password"
            autoComplete="current-password"
            required
            className="w-full pl-12 pr-12 py-4 border-2 border-slate-200 rounded-xl text-[15px] font-medium text-slate-900 focus:ring-0 focus:border-blue-500 outline-none transition-all placeholder:text-slate-400"
          />

          {/* Tombol Mata (Bisa di-klik) */}
          <div
            className="absolute inset-y-0 right-0 pr-4 flex items-center cursor-pointer group"
            onClick={() => setShowPassword(!showPassword)}
          >
            <i className={`fa-regular ${showPassword ? 'fa-eye-slash' : 'fa-eye'} text-slate-400 group-hover:text-slate-600 text-lg transition-colors`}></i>
          </div>
        </div>
      </div>

      {/* Tombol Masuk */}
      <button
        type="submit"
        disabled={loading}
        className="mt-6 bg-[#2b88d8] hover:bg-[#1a6ebd] disabled:opacity-60 disabled:cursor-not-allowed text-white text-center py-4 rounded-xl font-bold text-[16px] transition-all shadow-lg hover:shadow-xl hover:-translate-y-1"
      >
        {loading ? 'Memproses...' : 'Masuk'}
      </button>
    </form>
  );
}

export default function Login() {
  // Tampilan awal: login dummy (saat development), selain itu SSO
  const [mode, setMode] = useState(ADA_DUMMY ? 'lokal' : 'sso');

  return (
    <div className="min-h-screen w-full flex justify-center items-center bg-gradient-to-br from-[#689ec9] to-[#c7dbe8] p-4 font-sans relative">

      {/* Card Login */}
      <div className="bg-white rounded-3xl shadow-2xl w-full max-w-[500px] relative overflow-hidden min-h-[650px] flex flex-col">

        <div className="p-12 flex-1 z-10 flex flex-col justify-center">
          {/* Logo Tengah */}
          <div className="flex justify-center mb-8">
            <div className="w-[80px] h-[80px] flex items-center justify-center">
              <img src="/images/toga.png" alt="Logo SSO" className="w-full" />
            </div>
          </div>

          <h2 className="text-center text-[30px] font-extrabold text-slate-900 mb-10 tracking-tight">
            {KONFIG[mode].judul}
          </h2>

          <FormLogin key={mode} mode={mode} />

          {/* Tautan pindah form (hanya ada kalau login dummy tersedia) */}
          {ADA_DUMMY && (
            <button
              type="button"
              onClick={() => setMode(mode === 'lokal' ? 'sso' : 'lokal')}
              className="self-center mt-6 text-[14px] font-semibold text-[#2b88d8] hover:text-[#1a6ebd] hover:underline"
            >
              {mode === 'lokal' ? 'Login menggunakan SSO' : 'Kembali ke login dummy'}
            </button>
          )}
        </div>

        {/* Siluet Gedung Bawah */}
        <div className="absolute bottom-0 left-0 w-full z-0 opacity-60 pointer-events-none">
          <img src="/images/city.png" alt="City" className="w-full h-auto object-cover object-bottom" />
        </div>
      </div>

    </div>
  );
}