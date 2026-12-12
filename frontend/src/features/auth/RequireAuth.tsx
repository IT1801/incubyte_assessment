import { Navigate, Outlet, useLocation } from 'react-router';
import { useSession } from './SessionProvider';

export function RequireAuth() {
  const { user } = useSession();
  const location = useLocation();
  return user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location }} />;
}
