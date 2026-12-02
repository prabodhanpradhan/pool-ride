import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import { loadEnv } from '../../config/env.js';

describe('health module', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp(loadEnv({ LOG_LEVEL: 'silent' }));
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /api/v1/health returns ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ status: 'ok' });
    expect(new Date(res.json().timestamp).toString()).not.toBe('Invalid Date');
  });

  it('unknown routes return the shared error shape', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/does-not-exist' });

    expect(res.statusCode).toBe(404);
    expect(res.json()).toMatchObject({ error: { code: 'NOT_FOUND' } });
  });

  it('serves the OpenAPI contract at /docs/openapi.yaml', async () => {
    const res = await app.inject({ method: 'GET', url: '/docs/openapi.yaml' });

    expect(res.statusCode).toBe(200);
    expect(res.body).toContain('openapi: 3.1.0');
  });
});
