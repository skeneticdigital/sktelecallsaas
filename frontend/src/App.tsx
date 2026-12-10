import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';
import { TelecallerDashboard } from './pages/TelecallerDashboard';
import { AdminDashboard } from './pages/AdminDashboard';
import { CallingWorkspace } from './pages/CallingWorkspace';
import { LeadsPage } from './pages/LeadsPage';
import { CallHistoryPage } from './pages/CallHistoryPage';
import { FollowUpsPage } from './pages/FollowUpsPage';
import { EmployeesPage } from './pages/EmployeesPage';
import { ReportsPage } from './pages/ReportsPage';
import {
  AttendancePage,
  NotificationsPage,
  ScriptsPage,
  SettingsPage,
  TargetsPage,
} from './pages/OperationsPages';
import { SuperAdminDashboard } from './pages/SuperAdminDashboard';
import { SubscriptionPage } from './pages/SubscriptionPage';

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen flex items-center justify-center text-slate-500">Loading Skenetic CallFlow...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
};

const RoleDashboard: React.FC = () => {
  const { user } = useAuth();
  if (user?.role === 'super_admin') return <Navigate to="/super-admin" replace />;
  if (user?.role === 'telecaller') return <TelecallerDashboard />;
  return <AdminDashboard />;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="dashboard" element={<RoleDashboard />} />
            <Route path="my-leads" element={<LeadsPage />} />
            <Route path="leads" element={<LeadsPage />} />
            <Route path="calling" element={<CallingWorkspace />} />
            <Route path="calling/:leadId" element={<CallingWorkspace />} />
            <Route path="call-history" element={<CallHistoryPage />} />
            <Route path="followups" element={<FollowUpsPage />} />
            <Route path="employees" element={<EmployeesPage initialTab="list" />} />
            <Route path="performance" element={<EmployeesPage initialTab="performance" />} />
            <Route path="targets" element={<TargetsPage />} />
            <Route path="scripts" element={<ScriptsPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="attendance" element={<AttendancePage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="subscription" element={<SubscriptionPage />} />
            <Route path="super-admin" element={<SuperAdminDashboard />} />
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
