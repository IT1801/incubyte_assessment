import { Navigate, Outlet } from 'react-router';
import { useSession } from './SessionProvider';

export function RequireAuth() {
  const { user } = useSession();
  return user ? <Outlet /> : <Navigate to="/login" replace />;
}
