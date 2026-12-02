import type { FastifyPluginAsync } from 'fastify';
import { parseOrThrow } from '../../lib/validation.js';
import { requireAuth } from '../../plugins/authenticate.js';
import { currentUserId } from '../users/users.routes.js';
import { createRideSchema, rideIdParamsSchema, searchRidesQuerySchema } from './rides.schema.js';
import type { RidesService } from './rides.service.js';

export function createRidesRoutes(service: RidesService): FastifyPluginAsync {
  return async (app) => {
    app.get('/rides', async (request) => {
      const query = parseOrThrow(searchRidesQuerySchema, request.query);
      return { results: await service.search(query) };
    });

    app.post('/rides', { preHandler: requireAuth }, async (request, reply) => {
      const input = parseOrThrow(createRideSchema, request.body);
      const ride = await service.create(currentUserId(request), input);
      return reply.status(201).send(ride);
    });

    app.get('/rides/mine', { preHandler: requireAuth }, async (request) => {
      return { results: await service.listMine(currentUserId(request)) };
    });

    app.get('/rides/:rideId', async (request) => {
      const { rideId } = parseOrThrow(rideIdParamsSchema, request.params);
      return service.get(rideId, request.userId);
    });

    app.post('/rides/:rideId/cancel', { preHandler: requireAuth }, async (request) => {
      const { rideId } = parseOrThrow(rideIdParamsSchema, request.params);
      return service.cancel(currentUserId(request), rideId);
    });
  };
}
