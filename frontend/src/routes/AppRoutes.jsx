import { Navigate, Route, Routes } from "react-router-dom";
import LoginPage from "../pages/LoginPage";
import RegisterPage from "../pages/RegisterPage";
import NotFoundPage from "../pages/NotFoundPage";
import EmployeeDashboardPage from "../pages/EmployeeDashboardPage";
import CustomerDashboardPage from "../pages/CustomerDashboardPage";
import ManagerDashboardPage from "../pages/ManagerDashboardPage";
import DirectorDashboardPage from "../pages/DirectorDashboardPage";
import ProtectedRoute from "./ProtectedRoute";
import { useAuth } from "../hooks/useAuth";
import { dashboardByRole } from "../utils/roleDashboard";

function HomeRedirect() {
  const { isAuthenticated, user } = useAuth();
  return <Navigate to={isAuthenticated ? (dashboardByRole[user?.role] ?? "/login") : "/login"} replace />;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route element={<ProtectedRoute allowedRoles={["Employee"]} />}>
        <Route path="/employee/dashboard" element={<EmployeeDashboardPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={["Customer"]} />}>
        <Route path="/customer/dashboard" element={<CustomerDashboardPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={["Manager"]} />}>
        <Route path="/manager/dashboard" element={<ManagerDashboardPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={["Director"]} />}>
        <Route path="/director/dashboard" element={<DirectorDashboardPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
