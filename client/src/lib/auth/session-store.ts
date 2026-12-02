/** Tokens returned by the auth endpoints, persisted so a reload keeps the user signed in. */
export type StoredSession = {
  accessToken: string;
  refreshToken: string;
  /** Epoch milliseconds at which the access token stops being accepted. */
  accessTokenExpiresAt: number;
};

const STORAGE_KEY = 'poolride.session';

type Listener = (session: StoredSession | null) => void;
const listeners = new Set<Listener>();

function notify(session: StoredSession | null) {
  for (const listener of listeners) listener(session);
}

export const sessionStore = {
  /** Read from storage every time so tabs that rotated the tokens are picked up. */
  get(): StoredSession | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<StoredSession>;
      if (!parsed.accessToken || !parsed.refreshToken || typeof parsed.accessTokenExpiresAt !== 'number') {
        return null;
      }
      return parsed as StoredSession;
    } catch {
      return null;
    }
  },

  set(tokens: { accessToken: string; refreshToken: string; expiresIn: number }) {
    const session: StoredSession = {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      accessTokenExpiresAt: Date.now() + tokens.expiresIn * 1000,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    notify(session);
  },

  clear() {
    localStorage.removeItem(STORAGE_KEY);
    notify(null);
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) listener(sessionStore.get());
    };
    window.addEventListener('storage', onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener('storage', onStorage);
    };
  },
};
