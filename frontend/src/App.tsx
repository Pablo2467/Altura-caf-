
import {
  Navigate,
  Route,
  Routes,
} from 'react-router-dom';

// ==========================================
// PAGINAS PUBLICAS
// ==========================================

import PublicMenu from './pages/public/PublicMenu';
import CustomerTable from './pages/public/CustomerTable';

import Login from './pages/Login';

// ==========================================
// ADMINISTRACION
// ==========================================

import AdminLayout from './pages/admin/AdminLayout';
import AdminHome from './pages/admin/AdminHome';
import AdminProducts from './pages/admin/AdminProducts';
import AdminStaff from './pages/admin/AdminStaff';
import AdminDatabase from './pages/admin/AdminDatabase';
import AdminQr from './pages/admin/AdminQr';

// ==========================================
// MESEROS Y BARISTAS
// ==========================================

import WaiterHome from './pages/waiter/WaiterHome';
import TableOrder from './pages/waiter/TableOrder';
import BaristaHome from './pages/barista/BaristaHome';

// ==========================================
// COMPONENTES DE SEGURIDAD
// ==========================================

import ProtectedRoute from './components/ProtectedRoute';
import StaffLayout from './components/StaffLayout';
import ConnectionBanner from './components/ConnectionBanner';

export default function App() {
  return (
    <>
      <ConnectionBanner />

      <Routes>

        {/* RUTAS PUBLICAS */}

        <Route
          path="/"
          element={<PublicMenu />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        {/* KODELIA QR - CLIENTE */}

        <Route
          path="/table/:qrToken"
          element={<CustomerTable />}
        />

        {/* ADMINISTRACION */}

        <Route
          element={
            <ProtectedRoute
              roles={['ADMIN']}
            />
          }
        >
          <Route
            element={<StaffLayout />}
          >
            <Route
              element={<AdminLayout />}
            >
              <Route
                path="/admin"
                element={<AdminHome />}
              />

              <Route
                path="/admin/products"
                element={<AdminProducts />}
              />

              <Route
                path="/admin/staff"
                element={<AdminStaff />}
              />

              <Route
                path="/admin/database"
                element={<AdminDatabase />}
              />

              <Route
                path="/admin/qr"
                element={<AdminQr />}
              />
            </Route>
          </Route>
        </Route>

        {/* MESERO */}

        <Route
          element={
            <ProtectedRoute
              roles={['WAITER']}
            />
          }
        >
          <Route
            element={<StaffLayout />}
          >
            <Route
              path="/waiter"
              element={<WaiterHome />}
            />

            <Route
              path="/waiter/table/:tableId"
              element={<TableOrder />}
            />
          </Route>
        </Route>

        {/* BARISTA */}

        <Route
          element={
            <ProtectedRoute
              roles={['BARISTA']}
            />
          }
        >
          <Route
            element={<StaffLayout />}
          >
            <Route
              path="/barista"
              element={<BaristaHome />}
            />
          </Route>
        </Route>

        {/* RUTA NO ENCONTRADA */}

        <Route
          path="*"
          element={
            <Navigate
              to="/"
              replace
            />
          }
        />
      </Routes>
    </>
  );
}
