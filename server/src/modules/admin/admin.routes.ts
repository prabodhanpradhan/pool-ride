import type { FastifyPluginAsync } from 'fastify';
import { parseOrThrow } from '../../lib/validation.js';
import { requireAdmin } from '../../plugins/authenticate.js';
import { currentUserId } from '../users/users.routes.js';
import {
  auditLogQuerySchema,
  bookingIdParamsSchema,
  createMakeSchema,
  createModelSchema,
  listUsersQuerySchema,
  makeIdParamsSchema,
  reasonSchema,
  rideIdParamsSchema,
  userIdParamsSchema,
} from './admin.schema.js';
import type { AdminService } from './admin.service.js';

/** Every route here requires an admin account. Actions are recorded in the audit log. */
export function createAdminRoutes(service: AdminService): FastifyPluginAsync {
  return async (app) => {
    const adminOnly = { preHandler: requireAdmin };

    app.get('/admin/users', adminOnly, async (request) => {
      const query = parseOrThrow(listUsersQuerySchema, request.query);
      return { results: await service.listUsers(query.q, query.limit) };
    });

    app.get('/admin/users/:userId', adminOnly, async (request) => {
      const { userId } = parseOrThrow(userIdParamsSchema, request.params);
      return service.getUser(userId);
    });

    app.post('/admin/users/:userId/suspend', adminOnly, async (request) => {
      const { userId } = parseOrThrow(userIdParamsSchema, request.params);
      const input = parseOrThrow(reasonSchema, request.body);
      return service.suspendUser(currentUserId(request), userId, input);
    });

    app.post('/admin/users/:userId/unsuspend', adminOnly, async (request) => {
      const { userId } = parseOrThrow(userIdParamsSchema, request.params);
      return service.unsuspendUser(currentUserId(request), userId);
    });

    app.post('/admin/rides/:rideId/cancel', adminOnly, async (request) => {
      const { rideId } = parseOrThrow(rideIdParamsSchema, request.params);
      const input = parseOrThrow(reasonSchema, request.body);
      return service.cancelRide(currentUserId(request), rideId, input);
    });

    app.post('/admin/bookings/:bookingId/cancel', adminOnly, async (request) => {
      const { bookingId } = parseOrThrow(bookingIdParamsSchema, request.params);
      const input = parseOrThrow(reasonSchema, request.body);
      return service.cancelBooking(currentUserId(request), bookingId, input);
    });

    app.get('/admin/vehicle-makes', adminOnly, async () => {
      return { results: await service.listMakes() };
    });

    app.post('/admin/vehicle-makes', adminOnly, async (request, reply) => {
      const input = parseOrThrow(createMakeSchema, request.body);
      const make = await service.addMake(currentUserId(request), input);
      return reply.status(201).send({ ...make, models: [] });
    });

    app.post('/admin/vehicle-makes/:makeId/models', adminOnly, async (request, reply) => {
      const { makeId } = parseOrThrow(makeIdParamsSchema, request.params);
      const input = parseOrThrow(createModelSchema, request.body);
      const model = await service.addModel(currentUserId(request), makeId, input);
      return reply.status(201).send(model);
    });

    app.get('/admin/audit-log', adminOnly, async (request) => {
      const query = parseOrThrow(auditLogQuerySchema, request.query);
      return { results: await service.auditLog(query.limit) };
    });
  };
}
