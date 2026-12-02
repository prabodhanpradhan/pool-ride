import { sessionStore } from '../auth/session-store';
import type { components } from './schema';

export type ErrorResponse = components['schemas']['ErrorResponse'];
export type AuthResponse = components['schemas']['AuthResponse'];
export type FieldError = { field: string; message: string };

/** Error thrown for any non-2xx API response, carrying the server's error code. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: FieldError[] = [],
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Field-level messages keyed by field path, for showing errors next to form inputs. */
  fieldErrors(): Record<string, string> {
    return Object.fromEntries(this.details.map((detail) => [detail.field, detail.message]));
  }
}

// Relative by default: the Vite dev server proxies /api to the backend.
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api/v1';

// Refresh a little before expiry so a request does not race the token running out.
const REFRESH_MARGIN_MS = 30_000;

function toFieldErrors(details: unknown): FieldError[] {
  if (!Array.isArray(details)) return [];
  return details.filter(
    (item): item is FieldError =>
      typeof item === 'object' && item !== null && typeof item.field === 'string' && typeof item.message === 'string',
  );
}

async function send(path: string, init: RequestInit, accessToken: string | null): Promise<Response> {
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (accessToken) headers.set('Authorization', `Bearer ${accessToken}`);
  return fetch(`${API_BASE_URL}${path}`, { ...init, headers });
}

async function parse<T>(response: Response): Promise<T> {
  const body: unknown = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = (body as Partial<ErrorResponse> | null)?.error;
    throw new ApiError(
      response.status,
      error?.code ?? 'UNKNOWN_ERROR',
      error?.message ?? response.statusText ?? 'Something went wrong',
      toFieldErrors(error?.details),
    );
  }
  return body as T;
}

// Refresh tokens are single-use and reusing one revokes the session, so only one refresh may be in flight.
let refreshInFlight: Promise<string | null> | null = null;

function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;

  const startingSession = sessionStore.get();
  if (!startingSession) return Promise.resolve(null);

  refreshInFlight = (async () => {
    try {
      const response = await send(
        '/auth/refresh',
        { method: 'POST', body: JSON.stringify({ refreshToken: startingSession.refreshToken }) },
        null,
      );
      const auth = await parse<AuthResponse>(response);
      sessionStore.set(auth);
      return auth.accessToken;
    } catch (error) {
      // Another tab may have rotated the token while this request was running.
      const latest = sessionStore.get();
      if (latest && latest.refreshToken !== startingSession.refreshToken) return latest.accessToken;
      if (error instanceof ApiError && (error.status === 401 || error.status === 400)) sessionStore.clear();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function currentAccessToken(): Promise<string | null> {
  const session = sessionStore.get();
  if (!session) return null;
  if (session.accessTokenExpiresAt - REFRESH_MARGIN_MS > Date.now()) return session.accessToken;
  return refreshAccessToken();
}

/**
 * Fetch wrapper. Module API files call this with paths relative to /api/v1.
 * Sends the access token when signed in and retries once after refreshing an expired token.
 */
export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const isAuthEndpoint = path.startsWith('/auth/') && path !== '/auth/change-password';
  const token = isAuthEndpoint ? null : await currentAccessToken();

  let response = await send(path, init, token);
  if (response.status === 401 && token) {
    const refreshed = await refreshAccessToken();
    if (refreshed) response = await send(path, init, refreshed);
  }
  return parse<T>(response);
}

/** A readable message for any error thrown while calling the API. */
export function errorMessage(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (error instanceof ApiError) {
    if (error.status === 429) return 'Too many attempts. Please wait a moment and try again.';
    if (error.status >= 500) return 'Our servers are having trouble. Please try again shortly.';
    if (error.code === 'VALIDATION_ERROR' && error.details.length > 0) return error.details[0].message;
    return error.message;
  }
  if (error instanceof TypeError) return 'Cannot reach PoolRide. Check your connection and try again.';
  return fallback;
}
