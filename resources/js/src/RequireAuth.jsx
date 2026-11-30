import { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { authApi } from './AuthApi';
import { sudahLogin, getRoles, getActiveRole, setActiveRole, pathDashboard, cocokRole, perbaruiUser } from './Auth';

// Sesi di server diperiksa sekali setiap halaman dimuat (salinan di browser bisa tertinggal setelah sesi habis)
let sudahDiperiksa = false;

/**
 * Penjaga route.
 *  <Route element={<RequireAuth />}> ... </Route>                    : harus sudah login
 *  <Route element={<RequireAuth role="Keuangan" />}> ... </Route>    : harus punya role itu
 * Membuka URL role lain yang dimiliki pengguna otomatis menjadikannya role aktif.
 */
export default function RequireAuth({ role, children }) {
  const lokasi = useLocation();
  const [periksa, setPeriksa] = useState(sudahLogin() && !sudahDiperiksa);

  useEffect(() => {
    if (!periksa) return undefined;
    let batal = false;
    authApi
      .me()
      .then((user) => perbaruiUser(user))
      .catch(() => {
        // 401: AuthApi sudah menghapus sesi. Gangguan jaringan: pengguna tidak dikunci keluar.
      })
      .finally(() => {
        if (batal) return;
        sudahDiperiksa = true;
        setPeriksa(false);
      });
    return () => {
      batal = true;
    };
  }, [periksa]);

  if (!sudahLogin()) {
    return <Navigate to="/login" replace state={{ dari: lokasi.pathname }} />;
  }
  if (periksa) {
    return <div className="min-h-screen flex items-center justify-center text-slate-400 font-bold">Memuat...</div>;
  }

  if (role) {
    const roles = getRoles();
    const punya = cocokRole(roles, role); // nama persis di database (bisa beda penulisan dari prop)
    if (!punya) {
      const aktif = getActiveRole();
      const alih = roles.length > 1 ? '/select-role' : pathDashboard(aktif) || '/login';
      return <Navigate to={alih} replace />;
    }
    // Ditulis saat render (bukan di effect) agar Topbar yang dirender di bawahnya langsung membaca role yang benar
    if (getActiveRole() !== punya) setActiveRole(punya);
  }

  return children ?? <Outlet />;
}