import * as SecureStore from 'expo-secure-store';

/** Tokens returned by the auth endpoints. Kept in the phone's secure storage (Keychain / Keystore). */
export type StoredSession = {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds at which the access token stops being accepted. */
  accessTokenExpiresAt: number;
};

const STORAGE_KEY = 'poolride.session';

type Listener = (session: StoredSession | null) => void;
const listeners = new Set<Listener>();
let current: StoredSession | null = null;

function notify(session: StoredSession | null) {
  for (const listener of listeners) listener(session);
}

function parse(raw: string | null): StoredSession | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<StoredSession>;
    if (!parsed.accessToken || !parsed.refreshToken || typeof parsed.accessTokenExpiresAt !== 'number') return null;
    return parsed as StoredSession;
  } catch {
    return null;
  }
}

/**
 * The session is read from secure storage once at start-up and then kept in memory.
 * Secure storage is asynchronous, so token checks during requests use this cache.
 */
export const sessionStore = {
  async load(): Promise<StoredSession | null> {
    current = parse(await SecureStore.getItemAsync(STORAGE_KEY));
    return current;
  },

  get(): StoredSession | null {
    return current;
  },

  async set(tokens: { accessToken: string; refreshToken: string; expiresIn: number }): Promise<void> {
    const session: StoredSession = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      accessTokenExpiresAt: Date.now() + tokens.expiresIn * 1000,
    };
    current = session;
    await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(session));
    notify(session);
  },

  async clear(): Promise<void> {
    current = null;
    await SecureStore.deleteItemAsync(STORAGE_KEY);
    notify(null);
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
