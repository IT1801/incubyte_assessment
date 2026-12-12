import { ShieldCheck } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router';
import { useSession } from '../features/auth/SessionProvider';
import { ThemeToggle } from '../theme/ThemeToggle';
import { Wordmark } from '../ui/Wordmark';

const MAIN_CONTENT_ID = 'main-content';

export function AppShell() {
  const { user } = useSession();
  return (
    <div className="min-h-screen bg-bg text-text">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="sr-only rounded-full bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-2 md:px-6">
          <Link to="/events">
            <Wordmark />
          </Link>
          <nav aria-label="Main">
            <NavLink to="/events" className="font-medium aria-[current=page]:text-primary">
              Events
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {user && (
              <span className="flex items-center gap-2">
                <span className="text-sm font-medium">{user.name}</span>
                {user.role === 'admin' && (
                  <span
                    data-testid="admin-badge"
                    className="inline-flex items-center gap-1 rounded-full bg-info-bg px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-info"
                  >
                    <ShieldCheck size={14} aria-hidden="true" />
                    Admin
                  </span>
                )}
              </span>
            )}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <Outlet />
      </main>
    </div>
  );
}
