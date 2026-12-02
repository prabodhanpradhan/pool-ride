import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import { TEST_DATABASE_URL, bearer, captureEmails, registerUser, stubPlacesProvider, testEnv } from '../../test/helpers.js';

describe.skipIf(!TEST_DATABASE_URL)('users (requires TEST_DATABASE_URL)', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp(testEnv(), { placesProvider: stubPlacesProvider, emailSender: captureEmails().sender });
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /users/me returns the signed-in profile without the password hash', async () => {
    const session = await registerUser(app);

    const res = await app.inject({ method: 'GET', url: '/api/v1/users/me', headers: bearer(session.accessToken) });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ id: session.user.id, email: session.user.email });
    expect(res.json()).not.toHaveProperty('passwordHash');
  });

  it('PATCH /users/me updates the name, phone and bio', async () => {
    const session = await registerUser(app);

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/v1/users/me',
      headers: bearer(session.accessToken),
      payload: { fullName: 'Priya Nair', phone: '+91 98765 00003', bio: 'Non-smoker, music on' },
    });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      fullName: 'Priya Nair',
      phone: '+919876500003',
      bio: 'Non-smoker, music on',
    });
  });

  it('PATCH /users/me can clear the phone and bio with null', async () => {
    const session = await registerUser(app);

    const res = await app.inject({
      method: 'PATCH',
      url: '/api/v1/users/me',
      headers: bearer(session.accessToken),
      payload: { phone: null, bio: null },
    });

    expect(res.json()).toMatchObject({ phone: null, bio: null });
  });

  it('PATCH /users/me rejects an empty body and an invalid phone number', async () => {
    const session = await registerUser(app);
    const headers = bearer(session.accessToken);

    const empty = await app.inject({ method: 'PATCH', url: '/api/v1/users/me', headers, payload: {} });
    const badPhone = await app.inject({
      method: 'PATCH',
      url: '/api/v1/users/me',
      headers,
      payload: { phone: '12345' },
    });

    expect(empty.statusCode).toBe(400);
    expect(badPhone.statusCode).toBe(400);
  });

  it('public profiles hide email and phone', async () => {
    const session = await registerUser(app, { phone: '9876500009' });

    const res = await app.inject({ method: 'GET', url: `/api/v1/users/${session.user.id}` });

    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      id: session.user.id,
      fullName: session.user.fullName,
      bio: null,
      memberSince: expect.any(String),
    });
  });

  it('public profile of an unknown user returns 404', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/v1/users/${randomUUID()}` });
    expect(res.statusCode).toBe(404);
  });
});
