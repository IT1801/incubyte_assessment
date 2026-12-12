import { Navigate, Outlet, useLocation } from 'react-router';
import { returnPathFrom } from './LoginPage';
import { useSession } from './SessionProvider';

export function RedirectIfSignedIn() {
  const { user } = useSession();
  const location = useLocation();
  return user ? <Navigate to={returnPathFrom(location.state)} replace /> : <Outlet />;
}
