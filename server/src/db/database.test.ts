import type { FastifyInstance } from 'fastify';
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.js';
import { loadEnv } from '../config/env.js';
import { createDatabase } from './index.js';

// Nothing listens on port 1, so the connection is refused straight away
const UNREACHABLE_URL = 'postgres://poolride:poolride@127.0.0.1:1/poolride';

describe('database health (no database required)', () => {
  it('reports down when the database cannot be reached', async () => {
    const database = createDatabase(UNREACHABLE_URL);
    try {
      await expect(database.checkHealth()).resolves.toEqual({ status: 'down', postgisVersion: null });
    } finally {
      await database.pool.end();
    }
  });

  it('GET /api/v1/health/ready returns 503 when the database is down, and liveness stays up', async () => {
    const app: FastifyInstance = await buildApp(
      loadEnv({ LOG_LEVEL: 'silent', DATABASE_URL: UNREACHABLE_URL }),
    );
    try {
      const ready = await app.inject({ method: 'GET', url: '/api/v1/health/ready' });
      expect(ready.statusCode).toBe(503);
      expect(ready.json()).toEqual({
        status: 'unavailable',
        checks: { database: { status: 'down', postgisVersion: null } },
      });

      const live = await app.inject({ method: 'GET', url: '/api/v1/health' });
      expect(live.statusCode).toBe(200);
    } finally {
      await app.close();
    }
  });
});

// Runs only when a real PostgreSQL with PostGIS is available, for example:
//   $env:TEST_DATABASE_URL = 'postgres://poolride:poolride@localhost:5432/poolride'
const testDatabaseUrl = process.env.TEST_DATABASE_URL;

describe.skipIf(!testDatabaseUrl)('database health (requires TEST_DATABASE_URL)', () => {
  const database = createDatabase(testDatabaseUrl ?? UNREACHABLE_URL);

  afterAll(async () => {
    await database.pool.end();
  });

  it('reports up with the PostGIS version after migrations', async () => {
    const health = await database.checkHealth();

    expect(health.status).toBe('up');
    expect(health.postgisVersion).toMatch(/^\d+\.\d+/);
  });
});
