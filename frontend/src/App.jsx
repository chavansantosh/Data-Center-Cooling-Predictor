import { Navigate, Outlet, Route, Routes } from "react-router-dom";

import ProtectedRoute from "./components/ProtectedRoute.jsx";
import { useAuth } from "./context/AuthContext.jsx";
import BaseLayout from "./layouts/BaseLayout.jsx";
import CoolingAlertsPage from "./pages/CoolingAlertsPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import PredictionsPage from "./pages/PredictionsPage.jsx";
import SystemStatusPage from "./pages/SystemStatusPage.jsx";

function DashboardLayout() {
  const { user, logout } = useAuth();
  return (
    <BaseLayout onLogout={logout} username={user?.username}>
      <Outlet />
    </BaseLayout>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute>
            <DashboardLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<DashboardPage />} />
        <Route path="predictions" element={<PredictionsPage />} />
        <Route path="cooling-alerts" element={<CoolingAlertsPage />} />
        <Route path="system-status" element={<SystemStatusPage />} />
      </Route>
      <Route path="/" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
