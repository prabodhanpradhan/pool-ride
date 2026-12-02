import type { FastifyPluginAsync } from 'fastify';
import { parseOrThrow } from '../../lib/validation.js';
import { requireAuth } from '../../plugins/authenticate.js';
import { currentUserId } from '../users/users.routes.js';
import { vehicleIdParamsSchema, vehicleInputSchema, vehicleUpdateSchema } from './vehicles.schema.js';
import type { VehiclesService } from './vehicles.service.js';

export function createVehiclesRoutes(service: VehiclesService): FastifyPluginAsync {
  return async (app) => {
    app.get('/vehicle-catalog', async () => service.catalog());

    app.get('/vehicles', { preHandler: requireAuth }, async (request) => {
      return { vehicles: await service.list(currentUserId(request)) };
    });

    app.post('/vehicles', { preHandler: requireAuth }, async (request, reply) => {
      const input = parseOrThrow(vehicleInputSchema, request.body);
      const vehicle = await service.create(currentUserId(request), input);
      return reply.status(201).send(vehicle);
    });

    app.get('/vehicles/:vehicleId', { preHandler: requireAuth }, async (request) => {
      const { vehicleId } = parseOrThrow(vehicleIdParamsSchema, request.params);
      return service.get(currentUserId(request), vehicleId);
    });

    app.patch('/vehicles/:vehicleId', { preHandler: requireAuth }, async (request) => {
      const { vehicleId } = parseOrThrow(vehicleIdParamsSchema, request.params);
      const input = parseOrThrow(vehicleUpdateSchema, request.body);
      return service.update(currentUserId(request), vehicleId, input);
    });

    app.delete('/vehicles/:vehicleId', { preHandler: requireAuth }, async (request, reply) => {
      const { vehicleId } = parseOrThrow(vehicleIdParamsSchema, request.params);
      await service.remove(currentUserId(request), vehicleId);
      return reply.status(204).send();
    });
  };
}
