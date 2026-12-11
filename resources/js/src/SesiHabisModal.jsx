import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { dengarSesiHabis } from './sesiHabis';
import { hapusSesi, sudahLogin } from './Auth';

// Pop-up yang muncul bila sesi login habis saat pengguna sedang memakai aplikasi.
// Sengaja tidak bisa ditutup tanpa memilih tombol (klik di luar / Esc diabaikan), karena tanpa login semua data akan ditolak server.
export default function SesiHabisModal() {
  const [tampil, setTampil] = useState(false);
  const lokasi = useLocation();
  const navigate = useNavigate();
  const tombol = useRef(null);
  const lokasiRef = useRef(lokasi.pathname);
  lokasiRef.current = lokasi.pathname;

  useEffect(
    () =>
      dengarSesiHabis(() => {
        // abaikan bila memang belum/tidak sedang login (mis. di halaman login atau setelah tombol ditekan)
        if (!sudahLogin() || lokasiRef.current === '/login') return;
        setTampil(true);
      }),
    []
  );

  useEffect(() => {
    if (tampil) tombol.current?.focus();
  }, [tampil]);

  if (!tampil) return null;

  const loginKembali = () => {
    const dari = lokasiRef.current;
    hapusSesi();
    setTampil(false);
    navigate('/login', { replace: true, state: { dari } });
  };

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[2px]" role="alertdialog" aria-modal="true" aria-labelledby="judul-sesi-habis">
      <div className="w-full max-w-[440px] bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 text-center">
        <div className="mx-auto mb-4 w-14 h-14 rounded-full bg-amber-50 flex items-center justify-center text-[24px] text-amber-500">
          <i className="fa-solid fa-lock"></i>
        </div>
        <h2 id="judul-sesi-habis" className="text-[20px] font-extrabold text-slate-900 mb-2">Sesi Login Berakhir</h2>
        <p className="text-[14.5px] text-slate-600 font-medium leading-relaxed">
          Sesi login kamu sudah habis demi keamanan. Silakan login kembali untuk melanjutkan.
        </p>
        <button
          type="button"
          ref={tombol}
          onClick={loginKembali}
          className="mt-6 w-full px-5 py-3 rounded-xl text-[14.5px] font-bold text-white bg-[#1687F5] hover:bg-blue-600 shadow-sm transition-colors"
        >
          Login Kembali
        </button>
      </div>
    </div>
  );
}