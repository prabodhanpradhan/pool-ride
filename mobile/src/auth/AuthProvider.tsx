import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ApiError, type AuthResponse } from '../api/client';
import { sessionStore } from '../api/session-store';
import { authApi, usersApi, type User } from '../api/endpoints';

type Status = 'loading' | 'signedIn' | 'signedOut';

type AuthContextValue = {
  status: Status;
  user: User | null;
  login: (email: string, password: string) => Promise<User>;
  register: (input: { fullName: string; email: string; password: string; phone?: string }) => Promise<User>;
  logout: () => Promise<void>;
  /** Replace the stored session, for example after changing the password. */
  acceptSession: (auth: AuthResponse) => Promise<void>;
  /** Update the cached profile after an edit. */
  setUser: (user: User) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUserState] = useState<User | null>(null);

  // Start-up: restore the saved session and check it still works.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const session = await sessionStore.load();
      if (!session) {
        if (!cancelled) setStatus('signedOut');
        return;
      }
      try {
        const me = await usersApi.getMe();
        if (!cancelled) {
          setUserState(me);
          setStatus('signedIn');
        }
      } catch (error) {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) await sessionStore.clear();
        if (!cancelled) setStatus('signedOut');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // The API client clears the session when a refresh fails. Keep the UI in step with that.
  useEffect(
    () =>
      sessionStore.subscribe((session) => {
        if (!session) {
          setUserState(null);
          setStatus('signedOut');
          queryClient.clear();
        }
      }),
    [queryClient],
  );

  const acceptSession = useCallback(async (auth: AuthResponse) => {
    await sessionStore.set(auth);
    setUserState(auth.user);
    setStatus('signedIn');
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const auth = await authApi.login({ email, password });
      await acceptSession(auth);
      return auth.user;
    },
    [acceptSession],
  );

  const register = useCallback(
    async (input: { fullName: string; email: string; password: string; phone?: string }) => {
      const auth = await authApi.register(input);
      await acceptSession(auth);
      return auth.user;
    },
    [acceptSession],
  );

  const logout = useCallback(async () => {
    const session = sessionStore.get();
    await sessionStore.clear();
    queryClient.clear();
    if (session) await authApi.logout(session.refreshToken).catch(() => undefined);
  }, [queryClient]);

  const setUser = useCallback((next: User) => setUserState(next), []);

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, acceptSession, setUser }),
    [status, user, login, register, logout, acceptSession, setUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
