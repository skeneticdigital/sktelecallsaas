import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { Layout } from './components/Layout';
import { LoginPage } from './pages/LoginPage';

const TelecallerDashboard = lazy(() =>
  import('./pages/TelecallerDashboard').then((m) => ({ default: m.TelecallerDashboard }))
);
const AdminDashboard = lazy(() =>
  import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const CallingWorkspace = lazy(() =>
  import('./pages/CallingWorkspace').then((m) => ({ default: m.CallingWorkspace }))
);
const LeadsPage = lazy(() => import('./pages/LeadsPage').then((m) => ({ default: m.LeadsPage })));
const CallHistoryPage = lazy(() =>
  import('./pages/CallHistoryPage').then((m) => ({ default: m.CallHistoryPage }))
);
const FollowUpsPage = lazy(() =>
  import('./pages/FollowUpsPage').then((m) => ({ default: m.FollowUpsPage }))
);
const EmployeesPage = lazy(() =>
  import('./pages/EmployeesPage').then((m) => ({ default: m.EmployeesPage }))
);
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SuperAdminDashboard = lazy(() =>
  import('./pages/SuperAdminDashboard').then((m) => ({ default: m.SuperAdminDashboard }))
);
const SubscriptionPage = lazy(() =>
  import('./pages/SubscriptionPage').then((m) => ({ default: m.SubscriptionPage }))
);
const TargetsPage = lazy(() =>
  import('./pages/OperationsPages').then((m) => ({ default: m.TargetsPage }))
);
const ScriptsPage = lazy(() =>
  import('./pages/OperationsPages').then((m) => ({ default: m.ScriptsPage }))
);
const AttendancePage = lazy(() =>
  import('./pages/OperationsPages').then((m) => ({ default: m.AttendancePage }))
);
const NotificationsPage = lazy(() =>
  import('./pages/OperationsPages').then((m) => ({ default: m.NotificationsPage }))
);
const SettingsPage = lazy(() =>
  import('./pages/OperationsPages').then((m) => ({ default: m.SettingsPage }))
);

const PageLoader = () => (
  <div className="p-8 text-center text-sm text-slate-400">Loading...</div>
);

const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-500">
        Loading Skenetic CallFlow...
      </div>
    );
  }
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
        <Suspense fallback={<PageLoader />}>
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
        </Suspense>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
