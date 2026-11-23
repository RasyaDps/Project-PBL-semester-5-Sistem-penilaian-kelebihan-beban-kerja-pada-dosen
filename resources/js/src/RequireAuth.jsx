import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { sudahLogin, getRoles, getActiveRole, setActiveRole, pathDashboard, cocokRole } from './Auth';

/**
 * Penjaga route.
 *  <Route element={<RequireAuth />}> ... </Route>                    : harus sudah login
 *  <Route element={<RequireAuth role="Keuangan" />}> ... </Route>    : harus punya role itu
 * Membuka URL role lain yang dimiliki pengguna otomatis menjadikannya role aktif.
 */
export default function RequireAuth({ role, children }) {
  const lokasi = useLocation();

  if (!sudahLogin()) {
    return <Navigate to="/login" replace state={{ dari: lokasi.pathname }} />;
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