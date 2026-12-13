import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { createApiClient, type ApiClient } from './api-client';
import { logout, refresh } from './auth-api';
import type { AuthSession, User } from './types';

type SessionStatus = 'restoring' | 'signed-in' | 'signed-out';

type SessionState =
  | { status: 'restoring'; session: null }
  | { status: 'signed-out'; session: null; hasSessionEnded: boolean }
  | { status: 'signed-in'; session: AuthSession };

type SetSessionState = (update: SessionState | ((current: SessionState) => SessionState)) => void;

type SessionContextValue = {
  status: SessionStatus;
  user: User | null;
  hasSessionEnded: boolean;
  apiClient: ApiClient;
  signIn: (session: AuthSession) => void;
  signOut: () => Promise<void>;
};

const RESTORING: SessionState = { status: 'restoring', session: null };
const SIGNED_OUT: SessionState = { status: 'signed-out', session: null, hasSessionEnded: false };
const SESSION_ENDED: SessionState = { status: 'signed-out', session: null, hasSessionEnded: true };

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SessionState>(RESTORING);
  const [apiClient] = useState(() => createSessionApiClient(setState));
  useRestoreSessionOnce(apiClient, setState);
  const signIn = useCallback(
    (session: AuthSession) => {
      apiClient.setAccessToken(session.accessToken);
      setState({ status: 'signed-in', session });
    },
    [apiClient],
  );
  const signOut = useCallback(async () => {
    try {
      await logout();
    } finally {
      apiClient.setAccessToken(null);
      setState(SIGNED_OUT);
    }
  }, [apiClient]);
  const value = useMemo(
    () => ({
      status: state.status,
      user: state.session?.user ?? null,
      hasSessionEnded: state.status === 'signed-out' && state.hasSessionEnded,
      apiClient,
      signIn,
      signOut,
    }),
    [state, apiClient, signIn, signOut],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

function createSessionApiClient(setState: SetSessionState): ApiClient {
  const apiClient = createApiClient({
    refresh,
    onRefreshed: (session) => setState({ status: 'signed-in', session }),
    onSessionEnded: () => {
      apiClient.setAccessToken(null);
      setState(SESSION_ENDED);
    },
  });
  return apiClient;
}

function useRestoreSessionOnce(apiClient: ApiClient, setState: SetSessionState) {
  const hasStarted = useRef(false);
  useEffect(() => {
    if (hasStarted.current) return;
    hasStarted.current = true;
    const settle = (restored: SessionState) =>
      setState((current) => {
        if (current.status !== 'restoring') return current;
        if (restored.status === 'signed-in') apiClient.setAccessToken(restored.session.accessToken);
        return restored;
      });
    refresh().then(
      (session) => settle({ status: 'signed-in', session }),
      () => settle(SIGNED_OUT),
    );
  }, [apiClient, setState]);
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside a SessionProvider');
  return context;
}
