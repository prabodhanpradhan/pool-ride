import type { FastifyPluginAsync } from 'fastify';
import type { DatabaseHealth } from '../../db/index.js';
import { getHealthStatus } from './health.service.js';

export type HealthRoutesOptions = {
  checkDatabase: () => Promise<DatabaseHealth>;
};

/** Health module routes. Mounted under /api/v1 by app.ts. */
export function createHealthRoutes({ checkDatabase }: HealthRoutesOptions): FastifyPluginAsync {
  return async (app) => {
    // Liveness: the process is running
    app.get('/health', async () => getHealthStatus());

    // Readiness: the process can reach its database and PostGIS
    app.get('/health/ready', async (_request, reply) => {
      const database = await checkDatabase();
      const ready = database.status === 'up' && database.postgisVersion !== null;
      return reply.status(ready ? 200 : 503).send({
        status: ready ? 'ok' : 'unavailable',
        checks: { database },
      });
    });
  };
}
