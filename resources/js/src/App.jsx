import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import MainLayout from './layouts/MainLayout';
import LandingPage from './pages/auth/LandingPage';
import Login from './pages/auth/Login';
import SelectRole from './pages/auth/SelectRole';
import ProfilSaya from './components/ProfilSaya';
import RequireAuth from './RequireAuth';
import DialogHost from './Dialog';
import SesiHabisModal from './SesiHabisModal';

// Import Dashboard Pimpinan
import DashboardPengawasan from './pages/pimpinan/DashboardPengawasan';
import DataHonor from './pages/pimpinan/DataHonor';
import RekapHonor from './pages/pimpinan/RekapHonor';
import DataHonorPendidikan from './pages/pimpinan/DataHonorPendidikan';

// Import Dashboard & Verifikasi Keuangan
import DataVerifikasi from './pages/keuangan/DataVerifikasi';
import RekapHonorKeuangan from './pages/keuangan/RekapHonorKeuangan';
import DataVerifikasiHonorPendidikan from './pages/keuangan/DataVerifikasiHonorPendidikan';

// Import Role superadmin
import DashboardSuperAdmin from './pages/superadmin/DashboardSuperAdmin';
import ManajemenRole from './pages/superadmin/ManajemenRole';

//import Role Admin Input
import DashboardAdminInput from './pages/admin_input/DashboardAdminInput';
import MasterData from './pages/admin_input/MasterData';


// Import Role Dosen
import DashboardDosen from './pages/dosen/DashboardDosen';
import HonorariumDosen from './pages/dosen/HonorariumDosen';
import DistribusiSks from './pages/dosen/DistribusiSks';
import HonorNonPengajaran from './pages/dosen/HonorNonPengajaran';
// import honorPendidikan from './pages/dosen/HonorPendidikan';


function App() {
  return (
    <BrowserRouter>
     <DialogHost />
      <SesiHabisModal />
      <Routes>
        {/* Rute publik (tanpa login) */}
        <Route path="/landing" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />

        {/* Rute yang cukup dengan login (tanpa role tertentu) */}
        <Route element={<RequireAuth />}>
          <Route path="/select-role" element={<SelectRole />} />
          <Route path="/profil" element={<ProfilSaya />} />
        </Route>

        {/* Rute Dengan Layout Utama (Mendapatkan Sidebar & Topbar). Tiap grup dijaga oleh role-nya. */}
        <Route path="/" element={<MainLayout />}>
          <Route index element={<Navigate to="/landing" replace />} />

          {/* 1. Role Pimpinan */}
          <Route element={<RequireAuth role="Pimpinan" />}>
            <Route path="dashboard" element={<DashboardPengawasan />} />
            <Route path="data-honor" element={<DataHonor />} />
            <Route path="rekap-honor" element={<RekapHonor />} />
            <Route path="honor-pendidikan" element={<DataHonorPendidikan />} />
          </Route>

          {/* 2. Role Keuangan */}
          <Route element={<RequireAuth role="Keuangan" />}>
            <Route path="keuangan/dashboard" element={<DashboardPengawasan />} />
            <Route path="keuangan/verifikasi" element={<DataVerifikasi />} />
            <Route path="keuangan/rekap-honor" element={<RekapHonorKeuangan />} />
            <Route path="keuangan/honor-pendidikan" element={<DataVerifikasiHonorPendidikan />} />
          </Route>

          {/* 3. Role Super Admin */}
          <Route element={<RequireAuth role="Super Admin" />}>
            <Route path="superadmin/dashboard" element={<DashboardSuperAdmin />} />
            <Route path="superadmin/manajemen-role" element={<ManajemenRole />} />
          </Route>

          {/* 4. Role Admin Input */}
          <Route element={<RequireAuth role="Admin Input" />}>
            <Route path="admin-input/dashboard" element={<DashboardAdminInput />} />
            {/* ---> INILAH KEKUATAN RBAC: Kita daftarkan komponen Pimpinan untuk path Admin Input! <--- */}
            <Route path="admin-input/data-honor" element={<DataHonor />} />
            <Route path="admin-input/honor-pendidikan" element={<DataHonorPendidikan />} />
            <Route path="admin-input/rekap-honor" element={<RekapHonor />} />

            {/* Menu Khusus Admin Input */}
            <Route path="admin-input/master-data" element={<MasterData />} />
          </Route>

          {/* 5. Role Dosen */}
          <Route element={<RequireAuth role="Dosen" />}>
            <Route path="dosen/dashboard" element={<DashboardDosen />} />
            <Route path="dosen/distribusi-sks" element={<DistribusiSks />} />
            <Route path="dosen/honorarium" element={<HonorariumDosen />} />
            <Route path="dosen/honor-pendidikan" element={<honorPendidikan />} />
            <Route path="dosen/honor-non-pengajaran" element={<HonorNonPengajaran />} />
          </Route>
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;