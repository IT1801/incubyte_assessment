import { Navigate, Outlet, type RouteObject } from 'react-router';
import { RegisterPage } from '../features/auth/RegisterPage';
import { SessionProvider } from '../features/auth/SessionProvider';
import { EventsPage } from '../features/events/EventsPage';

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
      { path: '/register', element: <RegisterPage /> },
      { path: '/events', element: <EventsPage /> },
      { path: '*', element: <Navigate to="/events" replace /> },
    ],
  },
];
