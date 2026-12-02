import type { FastifyPluginAsync } from 'fastify';
import { parseOrThrow } from '../../lib/validation.js';
import { requireAuth } from '../../plugins/authenticate.js';
import { currentUserId } from '../users/users.routes.js';
import { rideIdParamsSchema } from '../rides/rides.schema.js';
import { bookRideSchema, bookingIdParamsSchema } from './bookings.schema.js';
import type { BookingsService } from './bookings.service.js';

export function createBookingsRoutes(service: BookingsService): FastifyPluginAsync {
  return async (app) => {
    app.post('/rides/:rideId/bookings', { preHandler: requireAuth }, async (request, reply) => {
      const { rideId } = parseOrThrow(rideIdParamsSchema, request.params);
      const { seats } = parseOrThrow(bookRideSchema, request.body);
      const booking = await service.book(currentUserId(request), rideId, seats);
      return reply.status(201).send(booking);
    });

    app.get('/rides/:rideId/bookings', { preHandler: requireAuth }, async (request) => {
      const { rideId } = parseOrThrow(rideIdParamsSchema, request.params);
      return { results: await service.listPassengers(currentUserId(request), rideId) };
    });

    app.get('/bookings/mine', { preHandler: requireAuth }, async (request) => {
      return { results: await service.listMine(currentUserId(request)) };
    });

    app.post('/bookings/:bookingId/cancel', { preHandler: requireAuth }, async (request) => {
      const { bookingId } = parseOrThrow(bookingIdParamsSchema, request.params);
      return service.cancel(currentUserId(request), bookingId);
    });
  };
}
