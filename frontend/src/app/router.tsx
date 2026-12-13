import { Navigate, Outlet, type RouteObject } from 'react-router';
import { AuthLayout } from '../features/auth/AuthLayout';
import { LoginPage } from '../features/auth/LoginPage';
import { RedirectIfSignedIn } from '../features/auth/RedirectIfSignedIn';
import { RegisterPage } from '../features/auth/RegisterPage';
import { RequireAuth } from '../features/auth/RequireAuth';
import { SessionProvider } from '../features/auth/SessionProvider';
import { AdminEventsPage } from '../features/admin/AdminEventsPage';
import { RequireAdmin } from '../features/admin/RequireAdmin';
import { MyBookingsPage } from '../features/bookings/MyBookingsPage';
import { EventsPage } from '../features/events/EventsPage';
import { AppShell } from './AppShell';

function SessionRoot() {
  return (
    <SessionProvider>
      <Outlet />
    </SessionProvider>
  );
}

export const routes: RouteObject[] = [
  {
    element: <SessionRoot />,
    children: [
      {
        element: <RedirectIfSignedIn />,
        children: [
          {
            path: '/login',
            element: (
              <AuthLayout>
                <LoginPage />
              </AuthLayout>
            ),
          },
          {
            path: '/register',
            element: (
              <AuthLayout>
                <RegisterPage />
              </AuthLayout>
            ),
          },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: '/events', element: <EventsPage /> },
              { path: '/bookings', element: <MyBookingsPage /> },
              { element: <RequireAdmin />, children: [{ path: '/admin', element: <AdminEventsPage /> }] },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/events" replace /> },
    ],
  },
];
