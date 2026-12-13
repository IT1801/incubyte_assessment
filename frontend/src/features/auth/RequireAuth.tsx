import { Navigate, Outlet, useLocation } from 'react-router';
import { SessionRestoring } from './SessionRestoring';
import { useSession } from './SessionProvider';

export function RequireAuth() {
  const { status, hasSessionEnded } = useSession();
  const location = useLocation();
  if (status === 'restoring') return <SessionRestoring />;
  if (status === 'signed-in') return <Outlet />;
  return <Navigate to="/login" replace state={{ from: location, sessionEnded: hasSessionEnded }} />;
}
