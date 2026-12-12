import { Navigate, Outlet } from 'react-router';
import { useSession } from './SessionProvider';

export function RedirectIfSignedIn() {
  const { user } = useSession();
  return user ? <Navigate to="/events" replace /> : <Outlet />;
}
