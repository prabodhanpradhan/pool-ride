import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import {
  TEST_DATABASE_URL,
  TEST_PASSWORD,
  bearer,
  captureEmails,
  registerUser,
  stubPlacesProvider,
  testEnv,
} from '../../test/helpers.js';

describe.skipIf(!TEST_DATABASE_URL)('auth (requires TEST_DATABASE_URL)', () => {
  let app: FastifyInstance;
  const emails = captureEmails();

  beforeAll(async () => {
    app = await buildApp(testEnv(), { placesProvider: stubPlacesProvider, emailSender: emails.sender });
  });

  afterAll(async () => {
    await app.close();
  });

  const post = (url: string, payload: unknown, headers: Record<string, string> = {}) =>
    app.inject({ method: 'POST', url: `/api/v1${url}`, payload: payload as object, headers });

  it('registers a user, normalizes the email and returns a token pair', async () => {
    const unique = randomUUID().slice(0, 8);
    const res = await post('/auth/register', {
      email: `  Ravi.${unique}@Example.TEST `,
      password: TEST_PASSWORD,
      fullName: 'Ravi Kumar',
      phone: '+91 98765 00002',
    });

    expect(res.statusCode).toBe(201);
    const body = res.json();
    expect(body.user.email).toBe(`ravi.${unique}@example.test`);
    expect(body.user.phone).toBe('+919876500002');
    expect(body.tokenType).toBe('Bearer');
    expect(body.expiresIn).toBe(900);
    expect(body.accessToken).toEqual(expect.any(String));
    expect(body.refreshToken).toEqual(expect.any(String));
    expect(body.user).not.toHaveProperty('passwordHash');
  });

  it('rejects a duplicate email with 409', async () => {
    const email = `dup-${randomUUID()}@example.test`;
    await post('/auth/register', { email, password: TEST_PASSWORD, fullName: 'First Person' });

    const res = await post('/auth/register', { email, password: TEST_PASSWORD, fullName: 'Second Person' });

    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'CONFLICT' } });
  });

  it('rejects a weak password with field details', async () => {
    const res = await post('/auth/register', {
      email: `weak-${randomUUID()}@example.test`,
      password: 'short',
      fullName: 'Weak Password',
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.details).toEqual(expect.arrayContaining([expect.objectContaining({ field: 'password' })]));
  });

  it('logs in with the right password and gives the same error for wrong password and unknown email', async () => {
    const user = await registerUser(app);
    const email = user.user.email;

    const ok = await post('/auth/login', { email, password: TEST_PASSWORD });
    expect(ok.statusCode).toBe(200);

    const wrongPassword = await post('/auth/login', { email, password: 'Wrong1234' });
    const unknownEmail = await post('/auth/login', { email: `nobody-${randomUUID()}@example.test`, password: 'Wrong1234' });

    expect(wrongPassword.statusCode).toBe(401);
    expect(unknownEmail.statusCode).toBe(401);
    expect(wrongPassword.json()).toEqual(unknownEmail.json());
  });

  it('rotates refresh tokens, and reusing an old one revokes the whole session', async () => {
    const session = await registerUser(app);

    const first = await post('/auth/refresh', { refreshToken: session.refreshToken });
    expect(first.statusCode).toBe(200);
    const rotated = first.json();
    expect(rotated.refreshToken).not.toBe(session.refreshToken);

    // Presenting the old token again is reuse: the new token must stop working too
    const reuse = await post('/auth/refresh', { refreshToken: session.refreshToken });
    expect(reuse.statusCode).toBe(401);

    const afterReuse = await post('/auth/refresh', { refreshToken: rotated.refreshToken });
    expect(afterReuse.statusCode).toBe(401);
  });

  it('logout ends the session, and is safe to call with an unknown token', async () => {
    const session = await registerUser(app);

    const logout = await post('/auth/logout', { refreshToken: session.refreshToken });
    expect(logout.statusCode).toBe(204);

    const refresh = await post('/auth/refresh', { refreshToken: session.refreshToken });
    expect(refresh.statusCode).toBe(401);

    const unknown = await post('/auth/logout', { refreshToken: 'x'.repeat(40) });
    expect(unknown.statusCode).toBe(204);
  });

  it('forgot-password returns 202 for known and unknown emails alike', async () => {
    const user = await registerUser(app);

    const known = await post('/auth/forgot-password', { email: user.user.email });
    const unknown = await post('/auth/forgot-password', { email: `nobody-${randomUUID()}@example.test` });

    expect(known.statusCode).toBe(202);
    expect(unknown.statusCode).toBe(202);
  });

  it('resets the password with the emailed token, signs out all sessions, and makes the token single-use', async () => {
    const session = await registerUser(app);
    const before = emails.messages.length;

    await post('/auth/forgot-password', { email: session.user.email });
    const message = emails.messages.slice(before).find((item) => item.to === session.user.email);
    const token = /token=([^\s]+)/.exec(message?.text ?? '')?.[1];
    expect(token, 'reset link should be emailed').toBeTruthy();

    const newPassword = 'Brand-New1';
    const reset = await post('/auth/reset-password', { token: decodeURIComponent(token ?? ''), newPassword });
    expect(reset.statusCode).toBe(204);

    // Old refresh token is no longer valid
    expect((await post('/auth/refresh', { refreshToken: session.refreshToken })).statusCode).toBe(401);
    // New password works, old one does not
    expect((await post('/auth/login', { email: session.user.email, password: newPassword })).statusCode).toBe(200);
    expect((await post('/auth/login', { email: session.user.email, password: TEST_PASSWORD })).statusCode).toBe(401);

    // The link cannot be used twice
    const again = await post('/auth/reset-password', { token: decodeURIComponent(token ?? ''), newPassword: 'Another-1' });
    expect(again.statusCode).toBe(400);
    expect(again.json()).toMatchObject({ error: { code: 'INVALID_RESET_TOKEN' } });
  });

  it('rejects a made-up reset token', async () => {
    const res = await post('/auth/reset-password', { token: 'z'.repeat(43), newPassword: 'Brand-New1' });

    expect(res.statusCode).toBe(400);
    expect(res.json()).toMatchObject({ error: { code: 'INVALID_RESET_TOKEN' } });
  });

  it('change-password requires the current password and returns fresh tokens', async () => {
    const session = await registerUser(app);
    const headers = bearer(session.accessToken);

    const wrong = await post('/auth/change-password', { currentPassword: 'Wrong1234', newPassword: 'Brand-New1' }, headers);
    expect(wrong.statusCode).toBe(403);

    const same = await post('/auth/change-password', { currentPassword: TEST_PASSWORD, newPassword: TEST_PASSWORD }, headers);
    expect(same.statusCode).toBe(400);

    const ok = await post('/auth/change-password', { currentPassword: TEST_PASSWORD, newPassword: 'Brand-New1' }, headers);
    expect(ok.statusCode).toBe(200);
    expect(ok.json().accessToken).toEqual(expect.any(String));

    // The session from before the change is signed out
    expect((await post('/auth/refresh', { refreshToken: session.refreshToken })).statusCode).toBe(401);
  });

  it('protected routes reject requests without a valid access token', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/users/me' });
    expect(res.statusCode).toBe(401);

    const bad = await app.inject({ method: 'GET', url: '/api/v1/users/me', headers: bearer('not-a-token') });
    expect(bad.statusCode).toBe(401);
  });
});
