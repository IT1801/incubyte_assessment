import { Link, NavLink, Outlet } from 'react-router';
import { useSession } from '../features/auth/SessionProvider';
import { ThemeToggle } from '../theme/ThemeToggle';

export function AppShell() {
  const { user } = useSession();
  return (
    <div className="min-h-screen bg-bg text-text">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-2 md:px-6">
          <Link to="/events" className="font-display text-xl font-bold">
            Box Office
          </Link>
          <nav aria-label="Main">
            <NavLink to="/events" className="font-medium aria-[current=page]:text-primary">
              Events
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {user && <span className="text-sm font-medium">{user.name}</span>}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <Outlet />
      </main>
    </div>
  );
}
