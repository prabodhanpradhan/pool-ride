import rateLimit from '@fastify/rate-limit';
import type { FastifyPluginAsync } from 'fastify';
import { parseOrThrow } from '../../lib/validation.js';
import type { PlacesService } from './places.service.js';
import { reversePlaceQuerySchema, searchPlacesQuerySchema } from './places.schema.js';

export type PlacesRoutesOptions = {
  service: PlacesService;
  rateLimitPerMinute: number;
};

/** Places module routes. Mounted under /api/v1 by app.ts. */
export function createPlacesRoutes({ service, rateLimitPerMinute }: PlacesRoutesOptions): FastifyPluginAsync {
  return async (app) => {
    // Limits each client to protect the upstream provider (public Photon has fair-use limits)
    await app.register(rateLimit, { max: rateLimitPerMinute, timeWindow: '1 minute' });

    app.get('/places/autocomplete', async (request) => {
      const query = parseOrThrow(searchPlacesQuerySchema, request.query);
      const results = await service.search(query);
      return { results };
    });

    app.get('/places/reverse', async (request) => {
      const query = parseOrThrow(reversePlaceQuerySchema, request.query);
      return service.reverse(query);
    });
  };
}
