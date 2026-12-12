import { Navigate, Outlet, type RouteObject } from 'react-router';
import { AuthLayout } from '../features/auth/AuthLayout';
import { RegisterPage } from '../features/auth/RegisterPage';
import { SessionProvider } from '../features/auth/SessionProvider';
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
        path: '/register',
        element: (
          <AuthLayout>
            <RegisterPage />
          </AuthLayout>
        ),
      },
      { element: <AppShell />, children: [{ path: '/events', element: <EventsPage /> }] },
      { path: '*', element: <Navigate to="/events" replace /> },
    ],
  },
];
