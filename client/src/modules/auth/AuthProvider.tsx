import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AuthResponse } from '../../lib/api/client';
import { sessionStore } from '../../lib/auth/session-store';
import { usersApi, type User } from '../users/users.api';
import { usersKeys } from '../users/users.queries';
import { authApi, type LoginRequest, type RegisterRequest } from './auth.api';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

type AuthContextValue = {
  status: AuthStatus;
  user: User | null;
  login: (input: LoginRequest) => Promise<User>;
  register: (input: RegisterRequest) => Promise<User>;
  logout: () => Promise<void>;
  /** Stores a token pair returned by an endpoint such as change-password. */
  acceptSession: (auth: AuthResponse) => void;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [hasSession, setHasSession] = useState(() => sessionStore.get() !== null);

  useEffect(
    () =>
      sessionStore.subscribe((session) => {
        setHasSession(session !== null);
        if (!session) queryClient.removeQueries({ queryKey: usersKeys.me() });
      }),
    [queryClient],
  );

  const me = useQuery({
    queryKey: usersKeys.me(),
    queryFn: usersApi.getMe,
    enabled: hasSession,
    staleTime: 5 * 60_000,
    retry: false,
  });

  const acceptSession = useCallback(
    (auth: AuthResponse) => {
      sessionStore.set(auth);
      queryClient.setQueryData(usersKeys.me(), auth.user);
    },
    [queryClient],
  );

  const login = useCallback(
    async (input: LoginRequest) => {
      const auth = await authApi.login(input);
      acceptSession(auth);
      return auth.user;
    },
    [acceptSession],
  );

  const register = useCallback(
    async (input: RegisterRequest) => {
      const auth = await authApi.register(input);
      acceptSession(auth);
      return auth.user;
    },
    [acceptSession],
  );

  const logout = useCallback(async () => {
    const session = sessionStore.get();
    sessionStore.clear();
    queryClient.clear();
    if (session) {
      // The local session is already gone, so a failed server call changes nothing for the user.
      await authApi.logout(session.refreshToken).catch(() => undefined);
    }
  }, [queryClient]);

  const user = hasSession ? (me.data ?? null) : null;
  const status: AuthStatus = !hasSession ? 'anonymous' : user ? 'authenticated' : me.isError ? 'anonymous' : 'loading';

  const value = useMemo<AuthContextValue>(
    () => ({ status, user, login, register, logout, acceptSession }),
    [status, user, login, register, logout, acceptSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
