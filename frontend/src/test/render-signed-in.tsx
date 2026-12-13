import { render } from '@testing-library/react';
import { useEffect, type ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router';
import { SessionProvider, useSession } from '../features/auth/SessionProvider';
import type { AuthSession } from '../features/auth/types';
import { ToastProvider } from '../ui/Toast';

export const defaultSession: AuthSession = {
  accessToken: 'access-token',
  user: { id: 'user-1', name: 'Ana Silva', email: 'ana@example.com', role: 'user' },
};

function SignedInAs({ session }: { session: AuthSession }) {
  const { signIn } = useSession();
  useEffect(() => signIn(session), [signIn, session]);
  return null;
}

function WhenSignedIn({ children }: { children: ReactNode }) {
  const { user } = useSession();
  return user ? children : null;
}

function CurrentUrl() {
  const { pathname, search } = useLocation();
  return <span hidden data-testid="current-url">{pathname + search}</span>;
}

export function renderSignedIn(
  ui: ReactNode,
  session: AuthSession = defaultSession,
  initialEntries: string[] = ['/'],
) {
  return render(
    <SessionProvider>
      <SignedInAs session={session} />
      <MemoryRouter initialEntries={initialEntries}>
        <ToastProvider>
          <WhenSignedIn>{ui}</WhenSignedIn>
          <CurrentUrl />
        </ToastProvider>
      </MemoryRouter>
    </SessionProvider>,
  );
}
