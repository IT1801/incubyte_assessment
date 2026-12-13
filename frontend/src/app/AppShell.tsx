import { Link, NavLink, Outlet } from 'react-router';
import { useSession } from '../features/auth/SessionProvider';
import { UserMenu } from '../features/auth/UserMenu';
import { ThemeToggle } from '../theme/ThemeToggle';
import { ToastProvider } from '../ui/Toast';
import { Wordmark } from '../ui/Wordmark';

const MAIN_CONTENT_ID = 'main-content';

export function AppShell() {
  const { user } = useSession();
  return (
    <ToastProvider>
    <div className="min-h-screen bg-bg text-text">
      <a
        href={`#${MAIN_CONTENT_ID}`}
        className="sr-only rounded-full bg-primary px-4 py-2 text-on-primary focus:not-sr-only focus:absolute focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 py-2 md:flex-nowrap md:px-6">
          <Link to="/events" className="whitespace-nowrap">
            <Wordmark />
          </Link>
          <nav aria-label="Main" className="order-last flex w-full gap-6 whitespace-nowrap md:order-none md:w-auto">
            <NavLink to="/events" className="inline-flex min-h-11 items-center font-medium aria-[current=page]:text-primary">
              Events
            </NavLink>
            <NavLink to="/bookings" className="inline-flex min-h-11 items-center font-medium aria-[current=page]:text-primary">
              My Bookings
            </NavLink>
            {user?.role === 'admin' && (
              <NavLink to="/admin" className="inline-flex min-h-11 items-center font-medium aria-[current=page]:text-primary">
                Admin
              </NavLink>
            )}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            {user && <UserMenu user={user} />}
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id={MAIN_CONTENT_ID} tabIndex={-1} className="mx-auto max-w-6xl px-4 py-8 md:px-6">
        <Outlet />
      </main>
    </div>
    </ToastProvider>
  );
}
