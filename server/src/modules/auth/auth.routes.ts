import rateLimit from '@fastify/rate-limit';
import type { FastifyPluginAsync } from 'fastify';
import { parseOrThrow } from '../../lib/validation.js';
import { requireAuth } from '../../plugins/authenticate.js';
import { currentUserId } from '../users/users.routes.js';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  refreshSchema,
  registerSchema,
  resetPasswordSchema,
} from './auth.schema.js';
import type { AuthService } from './auth.service.js';

export type AuthRoutesOptions = {
  service: AuthService;
  /** Requests per minute per client IP, applied to every auth endpoint */
  rateLimitPerMinute: number;
};

export function createAuthRoutes({ service, rateLimitPerMinute }: AuthRoutesOptions): FastifyPluginAsync {
  return async (app) => {
    // Auth endpoints are the main target for credential stuffing and email flooding
    await app.register(rateLimit, { max: rateLimitPerMinute, timeWindow: '1 minute' });

    app.post('/auth/register', async (request, reply) => {
      const input = parseOrThrow(registerSchema, request.body);
      const result = await service.register(input);
      return reply.status(201).send(result);
    });

    app.post('/auth/login', async (request) => {
      const input = parseOrThrow(loginSchema, request.body);
      return service.login(input);
    });

    app.post('/auth/refresh', async (request) => {
      const { refreshToken } = parseOrThrow(refreshSchema, request.body);
      return service.refresh(refreshToken);
    });

    app.post('/auth/logout', async (request, reply) => {
      const { refreshToken } = parseOrThrow(refreshSchema, request.body);
      await service.logout(refreshToken);
      return reply.status(204).send();
    });

    app.post('/auth/forgot-password', async (request, reply) => {
      const { email } = parseOrThrow(forgotPasswordSchema, request.body);
      await service.forgotPassword(email);
      return reply.status(202).send();
    });

    app.post('/auth/reset-password', async (request, reply) => {
      const { token, newPassword } = parseOrThrow(resetPasswordSchema, request.body);
      await service.resetPassword(token, newPassword);
      return reply.status(204).send();
    });

    app.post('/auth/change-password', { preHandler: requireAuth }, async (request) => {
      const { currentPassword, newPassword } = parseOrThrow(changePasswordSchema, request.body);
      return service.changePassword(currentUserId(request), currentPassword, newPassword);
    });
  };
}
