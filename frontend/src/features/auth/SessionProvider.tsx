import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { refresh } from './auth-api';
import type { AuthSession, User } from './types';

type SessionStatus = 'restoring' | 'signed-in' | 'signed-out';

type SessionState =
  | { status: 'restoring' | 'signed-out'; session: null }
  | { status: 'signed-in'; session: AuthSession };

type SessionContextValue = {
  status: SessionStatus;
  user: User | null;
  accessToken: string | null;
  signIn: (session: AuthSession) => void;
};

const RESTORING: SessionState = { status: 'restoring', session: null };
const SIGNED_OUT: SessionState = { status: 'signed-out', session: null };

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(RESTORING);
  useRestoreSessionOnce(setState);
  const signIn = useCallback((session: AuthSession) => setState({ status: 'signed-in', session }), []);
  const value = useMemo(
    () => ({
      status: state.status,
      user: state.session?.user ?? null,
      accessToken: state.session?.accessToken ?? null,
      signIn,
    }),
    [state, signIn],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

function useRestoreSessionOnce(setState: (update: (current: SessionState) => SessionState) => void) {
  const hasStarted = useRef(false);
  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    const settle = (restored: SessionState) =>
      setState((current) => (current.status === 'restoring' ? restored : current));
    refresh().then(
      (session) => settle({ status: 'signed-in', session }),
      () => settle(SIGNED_OUT),
    );
  }, [setState]);
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside a SessionProvider');
  return context;
}
