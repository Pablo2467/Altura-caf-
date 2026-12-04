import { Navigate, Route, Routes } from "react-router-dom";

// PAGINAS PUBLICAS

import PublicMenu from "./pages/public/PublicMenu";
import CustomerTable from "./pages/public/CustomerTable";
import Login from "./pages/Login";

// ADMINISTRACION

import AdminLayout from "./pages/admin/AdminLayout";
import AdminHome from "./pages/admin/AdminHome";
import AdminProducts from "./pages/admin/AdminProducts";
import AdminStaff from "./pages/admin/AdminStaff";
import AdminDatabase from "./pages/admin/AdminDatabase";
import AdminQr from "./pages/admin/AdminQr";
import AdminProduction from "./pages/admin/AdminProduction";
import AdminOperations from "./pages/admin/AdminOperations";

import WaiterHome from "./pages/waiter/WaiterHome";
import TableOrder from "./pages/waiter/TableOrder";
import BaristaHome from "./pages/barista/BaristaHome";

import ProtectedRoute from "./components/ProtectedRoute";
import StaffLayout from "./components/StaffLayout";
import ConnectionBanner from "./components/ConnectionBanner";
import AdminBranding from "./pages/admin/AdminBranding";

export default function App() {
  return (
    <>
      <ConnectionBanner />

      <Routes>
        {/* RUTAS PUBLICAS */}

        <Route path="/" element={<PublicMenu />} />

        <Route path="/login" element={<Login />} />

        <Route path="/table/:qrToken" element={<CustomerTable />} />

        {/* ADMINISTRACION */}

        <Route element={<ProtectedRoute roles={["ADMIN"]} />}>
          <Route element={<StaffLayout />}>
            <Route element={<AdminLayout />}>
              <Route path="/admin" element={<AdminHome />} />

              <Route path="/admin/products" element={<AdminProducts />} />

              <Route path="/admin/staff" element={<AdminStaff />} />

              <Route path="/admin/database" element={<AdminDatabase />} />

              <Route path="/admin/qr" element={<AdminQr />} />

              <Route path="/admin/production" element={<AdminProduction />} />

              {/* KODELIA PULSE */}

              <Route
                path="/admin/pulse"
                element={<AdminOperations key="pulse" mode="pulse" />}
              />

              {/* KODELIA FLOW */}

              <Route
                path="/admin/flow"
                element={<AdminOperations key="flow" mode="flow" />}
              />
            </Route>
          </Route>
        </Route>

        {/* MESEROS */}

        <Route element={<ProtectedRoute roles={["WAITER"]} />}>
          <Route element={<StaffLayout />}>
            <Route path="/waiter" element={<WaiterHome />} />

            <Route path="/waiter/table/:tableId" element={<TableOrder />} />
          </Route>
        </Route>

        {/* BARISTAS Y PRODUCCION */}

        <Route element={<ProtectedRoute roles={["BARISTA"]} />}>
          <Route element={<StaffLayout />}>
            <Route path="/barista" element={<BaristaHome />} />
          </Route>
        </Route>

        {/* RUTA NO ENCONTRADA */}

        <Route path="*" element={<Navigate to="/" replace />} />
        <Route path="/admin/branding" element={<AdminBranding />} />
      </Routes>
    </>
  );
}
