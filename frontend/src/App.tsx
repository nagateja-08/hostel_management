import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/layout/AppShell';
import { TenantShell } from './components/layout/TenantShell';
import { ToastContainer } from './components/ui/ToastContainer';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { PaymentsPage } from './pages/PaymentsPage';
import { PendingRentPage } from './pages/PendingRentPage';
import { RegisterPage } from './pages/RegisterPage';
import { ReportsPage } from './pages/ReportsPage';
import { RoomsPage } from './pages/RoomsPage';
import { SettingsPage } from './pages/SettingsPage';
import { TenantDetailPage } from './pages/TenantDetailPage';
import { TenantsPage } from './pages/TenantsPage';
import { TenantOverviewPage } from './pages/tenant/TenantOverviewPage';
import { TenantPayPage } from './pages/tenant/TenantPayPage';
import { TenantPaymentsPage } from './pages/tenant/TenantPaymentsPage';
import { TenantProfilePage } from './pages/tenant/TenantProfilePage';

function AdminRoute({ children }: { children: React.ReactNode }) {
  const { role, owner, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9F6] text-[13px] text-[#777F79]">
        Loading admin workspace...
      </div>
    );
  }
  if (role === 'tenant') {
    return <Navigate to="/tenant" replace />;
  }
  if (!owner) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function TenantRoute({ children }: { children: React.ReactNode }) {
  const { role, tenantUser, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9F6] text-[13px] text-[#777F79]">
        Loading resident portal...
      </div>
    );
  }
  if (role === 'admin') {
    return <Navigate to="/" replace />;
  }
  if (!tenantUser) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { role, owner, tenantUser, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9F6] text-[13px] text-[#777F79]">
        Loading...
      </div>
    );
  }
  if (role === 'admin' && owner) {
    return <Navigate to="/" replace />;
  }
  if (role === 'tenant' && tenantUser) {
    return <Navigate to="/tenant" replace />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <RegisterPage />
                </PublicOnlyRoute>
              }
            />

            {/* Admin Portal Routes */}
            <Route
              element={
                <AdminRoute>
                  <AppShell />
                </AdminRoute>
              }
            >
              <Route path="/" element={<DashboardPage />} />
              <Route path="/tenants" element={<TenantsPage />} />
              <Route path="/tenants/:id" element={<TenantDetailPage />} />
              <Route path="/rooms" element={<RoomsPage />} />
              <Route path="/payments" element={<PaymentsPage />} />
              <Route path="/pending-rent" element={<PendingRentPage />} />
              <Route path="/reports" element={<ReportsPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Route>

            {/* Tenant Portal Routes */}
            <Route
              element={
                <TenantRoute>
                  <TenantShell />
                </TenantRoute>
              }
            >
              <Route path="/tenant" element={<TenantOverviewPage />} />
              <Route path="/tenant/pay" element={<TenantPayPage />} />
              <Route path="/tenant/payments" element={<TenantPaymentsPage />} />
              <Route path="/tenant/profile" element={<TenantProfilePage />} />
            </Route>

            <Route path="*" element={<Navigate to="/login" replace />} />
          </Routes>
        </BrowserRouter>
        <ToastContainer />
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
