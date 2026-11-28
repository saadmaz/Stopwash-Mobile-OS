import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { subscribeUnauthenticated } from '@/lib/api';
import { api } from '@/lib/endpoints';
import {
  clearDevice,
  clearSession,
  getDevice,
  getSession,
  setDevice,
  setSession,
  type DevicePairing,
  type StoredSession,
} from '@/lib/session';
import type { SignInResult } from '@/lib/types';

interface AuthState {
  device: DevicePairing | null;
  session: StoredSession | null;
  permissions: string[];
  can: (permission: string) => boolean;
  pair: (d: DevicePairing) => void;
  unpair: () => void;
  signedIn: (r: SignInResult) => void;
  signOut: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [device, setDeviceState] = useState(getDevice);
  const [session, setSessionState] = useState(() => getSession());

  const signOut = useCallback(() => {
    clearSession();
    setSessionState(null);
    qc.clear();
  }, [qc]);

  useEffect(() => subscribeUnauthenticated(signOut), [signOut]);

  // Sign the phone out when the token expires, so a pocketed phone never stays signed in.
  useEffect(() => {
    if (!session) return;
    const ms = new Date(session.expiresAt).getTime() - Date.now();
    const t = setTimeout(signOut, Math.max(0, Math.min(ms, 2 ** 31 - 1)));
    return () => clearTimeout(t);
  }, [session, signOut]);

  const me = useQuery({ queryKey: ['me', session?.user.id], queryFn: api.me, enabled: !!session });
  const permissions = useMemo(() => me.data?.permissions ?? [], [me.data]);

  const value = useMemo<AuthState>(
    () => ({
      device,
      session,
      permissions,
      can: (p) => permissions.includes(p),
      pair: (d) => {
        setDevice(d);
        setDeviceState(d);
      },
      unpair: () => {
        clearDevice();
        setDeviceState(null);
        signOut();
      },
      signedIn: (r) => {
        setSession(r);
        setSessionState(getSession());
      },
      signOut,
    }),
    [device, session, permissions, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
