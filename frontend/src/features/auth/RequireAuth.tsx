import { Navigate, Outlet, useLocation } from 'react-router';
import { SessionRestoring } from './SessionRestoring';
import { useSession } from './SessionProvider';

export function RequireAuth() {
  const { status } = useSession();
  const location = useLocation();
  if (status === 'restoring') return <SessionRestoring />;
  return status === 'signed-in' ? <Outlet /> : <Navigate to="/login" replace state={{ from: location }} />;
}
