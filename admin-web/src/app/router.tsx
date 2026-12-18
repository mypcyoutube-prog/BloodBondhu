import * as React from 'react';
import { createBrowserRouter, Navigate, useLocation } from 'react-router-dom';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { useSession, useRole } from './hooks';
import { highestRole, canPage, type Page, type Role } from '@/lib/permissions';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { NoAccessScreen } from '@/features/auth/NoAccessScreen';
import { DashboardPage } from '@/features/dashboard/DashboardPage';
import { RequestsPage } from '@/features/requests/RequestsPage';
import { UsersPage } from '@/features/users/UsersPage';
import { AppointmentsPage } from '@/features/appointments/AppointmentsPage';
import { DeleteRequestsPage } from '@/features/deleteRequests/DeleteRequestsPage';
import { ReportsPage } from '@/features/reports/ReportsPage';
import { BroadcastsPage } from '@/features/broadcasts/BroadcastsPage';
import { EventsPage } from '@/features/events/EventsPage';
import { NoticesPage } from '@/features/notices/NoticesPage';
import { HospitalsPage } from '@/features/hospitals/HospitalsPage';
import { HomeContentPage } from '@/features/homeContent/HomeContentPage';
import { NotificationsAdminPage } from '@/features/notificationsAdmin/NotificationsAdminPage';
import { AuditLogsPage } from '@/features/auditLogs/AuditLogsPage';
import { SettingsPage } from '@/features/settings/SettingsPage';

function RequireAuth({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const location = useLocation();
  if (!session) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />;
  }
  const role = highestRole((session.roles ?? []).filter((r) => r.status === 'active').map((r) => r.role));
  if (!role) {
    return <NoAccessScreen />;
  }
  return <>{children}</>;
}

function RequireRole({ page, children }: { page: Page; children: React.ReactNode }) {
  const role = useRole();
  const allowed = canPage(role, page);
  if (!allowed) {
    return <Navigate to="/403" replace />;
  }
  return <>{children}</>;
}

function ForbiddenPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-5xl font-bold text-destructive">403</p>
      <p className="text-muted-foreground">forbidden</p>
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-5xl font-bold">404</p>
      <p className="text-muted-foreground">notFound</p>
    </div>
  );
}

const page = (p: Page, node: React.ReactNode) => <RequireRole page={p}>{node}</RequireRole>;

export const router = createBrowserRouter([
  { path: '/login', element: <LoginScreen /> },
  { path: '/403', element: <ForbiddenPage /> },
  {
    path: '/',
    element: (
      <RequireAuth>
        <AdminLayout />
      </RequireAuth>
    ),
    children: [
      { index: true, element: page('dashboard', <DashboardPage />) },
      { path: 'requests', element: page('requests', <RequestsPage />) },
      { path: 'users', element: page('users', <UsersPage />) },
      { path: 'appointments', element: page('appointments', <AppointmentsPage />) },
      { path: 'delete-requests', element: page('deleteRequests', <DeleteRequestsPage />) },
      { path: 'reports', element: page('reports', <ReportsPage />) },
      { path: 'broadcasts', element: page('broadcasts', <BroadcastsPage />) },
      { path: 'events', element: page('events', <EventsPage />) },
      { path: 'notices', element: page('notices', <NoticesPage />) },
      { path: 'hospitals', element: page('hospitals', <HospitalsPage />) },
      { path: 'home-content', element: page('homeContent', <HomeContentPage />) },
      { path: 'notification-logs', element: page('notificationLogs', <NotificationsAdminPage />) },
      { path: 'audit-logs', element: page('auditLogs', <AuditLogsPage />) },
      { path: 'settings', element: page('settings', <SettingsPage />) },
    ],
  },
  { path: '*', element: <NotFoundPage /> },
]);

export type { Role };
