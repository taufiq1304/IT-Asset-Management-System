import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import { LoginPage, ForgotPasswordPage, ResetPasswordPage } from './pages/AuthPages';
import DashboardPage from './pages/DashboardPage';
import AssetsPage from './pages/AssetsPage';
import { AssetDetailPage } from './pages/AssetDetailPage';
import TransfersPage from './pages/TransfersPage';
import WarrantiesPage from './pages/WarrantiesPage';
import { MaintenancePage, TicketsPage, RetirementsPage } from './pages/OperationsPage';
import ProcurementPage from './pages/ProcurementPage';
import { VendorsPage, InventoryPage } from './pages/VendorsInventoryPage';
import { OrganizationPage, UsersPage } from './pages/OrganizationUsersPage';
import { ReportsPage, NotificationsPage, AuditLogsPage, SettingsPage } from './pages/ReportsAuditSettingsPage';

function Protected({ perm, any = [], children }) {
  const { user, loading, hasPermission, hasAnyPermission } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        <Loader2 className="h-7 w-7 animate-spin mr-2 text-indigo-600" /> Restoring session...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (perm && !hasPermission(perm)) return <Navigate to="/" replace />;
  if (any.length && !hasAnyPermission(...any)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route path="/" element={<Protected><Layout /></Protected>}>
              <Route index element={<DashboardPage />} />
              <Route path="assets" element={<Protected perm="ASSET_VIEW"><AssetsPage /></Protected>} />
              <Route path="assets/:id" element={<Protected perm="ASSET_VIEW"><AssetDetailPage /></Protected>} />
              <Route path="scan/:token" element={<Protected perm="ASSET_VIEW"><AssetDetailPage scanMode /></Protected>} />
              <Route path="transfers" element={<Protected any={['ASSET_VIEW', 'ASSET_ASSIGN', 'ASSET_TRANSFER']}><TransfersPage /></Protected>} />
              <Route path="warranties" element={<Protected any={['WARRANTY_VIEW', 'WARRANTY_CLAIM']}><WarrantiesPage /></Protected>} />
              <Route path="maintenance" element={<Protected any={['MAINTENANCE_MANAGE', 'ASSET_REPAIR', 'ASSET_VIEW']}><MaintenancePage /></Protected>} />
              <Route path="tickets" element={<Protected any={['TICKET_CREATE', 'TICKET_MANAGE']}><TicketsPage /></Protected>} />
              <Route path="retirements" element={<Protected any={['ASSET_RETIRE', 'ASSET_DISPOSE']}><RetirementsPage /></Protected>} />
              <Route path="procurement" element={<Protected any={['PROCUREMENT_MANAGE', 'REQUEST_APPROVE']}><ProcurementPage /></Protected>} />
              <Route path="vendors" element={<Protected any={['VENDOR_MANAGE', 'PROCUREMENT_MANAGE', 'WARRANTY_VIEW']}><VendorsPage /></Protected>} />
              <Route path="inventory" element={<Protected any={['INVENTORY_MANAGE', 'ASSET_VIEW']}><InventoryPage /></Protected>} />
              <Route path="organization" element={<Protected any={['SETTINGS_MANAGE', 'USER_VIEW', 'ASSET_CREATE']}><OrganizationPage /></Protected>} />
              <Route path="users" element={<Protected any={['USER_VIEW', 'ROLE_MANAGE']}><UsersPage /></Protected>} />
              <Route path="reports" element={<Protected perm="REPORT_VIEW"><ReportsPage /></Protected>} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="audit-logs" element={<Protected perm="AUDIT_VIEW"><AuditLogsPage /></Protected>} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
