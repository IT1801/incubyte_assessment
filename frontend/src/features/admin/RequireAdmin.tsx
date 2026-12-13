import { Navigate, Outlet } from 'react-router';
import { useSession } from '../auth/SessionProvider';

export function RequireAdmin() {
  const { user } = useSession();
  if (user?.role !== 'admin') return <Navigate to="/events" replace />;
  return <Outlet />;
}
