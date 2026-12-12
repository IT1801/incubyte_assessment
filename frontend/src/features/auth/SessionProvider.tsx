import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { AuthSession, User } from './types';

type SessionContextValue = {
  user: User | null;
  accessToken: string | null;
  signIn: (session: AuthSession) => void;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(null);
  const value = useMemo(
    () => ({ user: session?.user ?? null, accessToken: session?.accessToken ?? null, signIn: setSession }),
    [session],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside a SessionProvider');
  return context;
}
