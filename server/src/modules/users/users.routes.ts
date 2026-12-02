import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import { requireAuth } from '../../plugins/authenticate.js';
import { parseOrThrow } from '../../lib/validation.js';
import { updateProfileSchema, userIdParamsSchema } from './users.schema.js';
import type { UsersService } from './users.service.js';

export function createUsersRoutes(service: UsersService): FastifyPluginAsync {
  return async (app) => {
    app.get('/users/me', { preHandler: requireAuth }, async (request) => {
      return service.getMe(currentUserId(request));
    });

    app.patch('/users/me', { preHandler: requireAuth }, async (request) => {
      const input = parseOrThrow(updateProfileSchema, request.body);
      return service.updateMe(currentUserId(request), input);
    });

    app.get('/users/:userId', async (request) => {
      const { userId } = parseOrThrow(userIdParamsSchema, request.params);
      return service.getPublicProfile(userId);
    });
  };
}

/** Only call from routes that run requireAuth first. */
export function currentUserId(request: FastifyRequest): string {
  if (!request.userId) throw new Error('currentUserId called without requireAuth');
  return request.userId;
}
