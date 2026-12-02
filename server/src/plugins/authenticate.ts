import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AccountSuspendedError, ForbiddenError, UnauthorizedError } from '../lib/errors.js';
import type { AccessTokenService } from '../modules/auth/auth.jwt.js';

export type AccountRole = 'user' | 'admin';

/** What a request is allowed to do, read from the database on every authenticated request. */
export type Principal = { id: string; role: AccountRole; suspended: boolean };

declare module 'fastify' {
  interface FastifyRequest {
    /** Set by the authenticate hook for requests that carry a valid token for an active account. */
    userId: string | null;
    userRole: AccountRole | null;
    /** True when the token is valid but the account has been suspended. */
    accountSuspended: boolean;
  }
}

/**
 * Reads `Authorization: Bearer <token>` and loads the account behind it. It never rejects by itself:
 * routes that need a user use requireAuth or requireAdmin as a preHandler.
 *
 * The account is loaded on every request (one primary-key lookup) so that a suspension or a role
 * change takes effect at once, rather than when the access token expires.
 */
export function registerAuthentication(
  app: FastifyInstance,
  tokens: AccessTokenService,
  loadPrincipal: (userId: string) => Promise<Principal | undefined>,
): void {
  app.decorateRequest('userId', null);
  app.decorateRequest('userRole', null);
  app.decorateRequest('accountSuspended', false);

  app.addHook('onRequest', async (request) => {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) return;

    const userId = await tokens.verify(header.slice('Bearer '.length).trim());
    if (!userId) return;

    const principal = await loadPrincipal(userId);
    if (!principal) return;

    if (principal.suspended) {
      request.accountSuspended = true;
      return;
    }
    request.userId = principal.id;
    request.userRole = principal.role;
  });
}

/** preHandler for routes that need a signed-in user. */
export async function requireAuth(request: FastifyRequest): Promise<void> {
  if (request.accountSuspended) throw new AccountSuspendedError();
  if (!request.userId) throw new UnauthorizedError();
}

/** preHandler for routes that only admins may call. */
export async function requireAdmin(request: FastifyRequest): Promise<void> {
  await requireAuth(request);
  if (request.userRole !== 'admin') {
    throw new ForbiddenError('Admin access is required');
  }
}
