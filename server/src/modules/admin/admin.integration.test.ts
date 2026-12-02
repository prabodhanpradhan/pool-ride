import { randomUUID } from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import {
  ELECTRONIC_CITY,
  TEST_DATABASE_URL,
  TEST_PASSWORD,
  WHITEFIELD,
  bearer,
  captureEmails,
  createVehicle,
  istDateTime,
  promoteToAdmin,
  publishRide,
  registerUser,
  stubPlacesProvider,
  testEnv,
} from '../../test/helpers.js';

describe.skipIf(!TEST_DATABASE_URL)('admin (requires TEST_DATABASE_URL)', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp(testEnv(), { placesProvider: stubPlacesProvider, emailSender: captureEmails().sender });
  });

  afterAll(async () => {
    await app.close();
  });

  /** A new account with the admin role. The role is read from the database on each request, so no re-login is needed. */
  async function adminSession() {
    const session = await registerUser(app);
    await promoteToAdmin(session.user.email);
    return session;
  }

  const api = (method: 'GET' | 'POST' | 'PATCH', url: string, token: string, payload?: object) =>
    app.inject({ method, url: `/api/v1${url}`, headers: bearer(token), payload: payload as object | undefined });

  const suspend = (adminToken: string, userId: string, reason = 'Repeated no-shows') =>
    api('POST', `/admin/users/${userId}/suspend`, adminToken, { reason });

  const searchQuery = (extra: Record<string, string> = {}) =>
    new URLSearchParams({
      originLat: String(WHITEFIELD.latitude),
      originLon: String(WHITEFIELD.longitude),
      destinationLat: String(ELECTRONIC_CITY.latitude),
      destinationLon: String(ELECTRONIC_CITY.longitude),
      ...extra,
    }).toString();

  it('only admins reach the admin pages, and the role is visible on your profile', async () => {
    const passenger = await registerUser(app);
    const admin = await adminSession();

    const anonymous = await app.inject({ method: 'GET', url: '/api/v1/admin/users' });
    const asPassenger = await api('GET', '/admin/users', passenger.accessToken);
    const asAdmin = await api('GET', '/admin/users', admin.accessToken);
    const me = await app.inject({ method: 'GET', url: '/api/v1/users/me', headers: bearer(admin.accessToken) });

    expect(anonymous.statusCode).toBe(401);
    expect(asPassenger.statusCode).toBe(403);
    expect(asAdmin.statusCode).toBe(200);
    expect(me.json().role).toBe('admin');
  });

  it('searches users and shows their role and suspension state', async () => {
    const admin = await adminSession();
    const target = await registerUser(app);
    const token = target.user.email.split('@')[0].replace('user-', '');

    const res = await api('GET', `/admin/users?q=${token}`, admin.accessToken);

    expect(res.statusCode).toBe(200);
    expect(res.json().results).toEqual([
      expect.objectContaining({ id: target.user.id, role: 'user', suspendedAt: null }),
    ]);
  });

  it('a suspended account is signed out everywhere, and can sign in again after it is lifted', async () => {
    const admin = await adminSession();
    const target = await registerUser(app);

    const suspended = await suspend(admin.accessToken, target.user.id);
    expect(suspended.statusCode).toBe(200);
    expect(suspended.json().suspendedAt).toEqual(expect.any(String));

    // Access token that was valid a moment ago is refused at once
    const profile = await api('GET', '/users/me', target.accessToken);
    expect(profile.statusCode).toBe(403);
    expect(profile.json().error.code).toBe('ACCOUNT_SUSPENDED');

    // Signing in gives the same message, but only after the password is checked
    const login = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: target.user.email, password: TEST_PASSWORD },
    });
    const wrongPassword = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: target.user.email, password: 'Wrong1234' },
    });
    expect(login.statusCode).toBe(403);
    expect(login.json().error.code).toBe('ACCOUNT_SUSPENDED');
    expect(wrongPassword.statusCode).toBe(401);

    // Refresh tokens were revoked by the suspension
    const refresh = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/refresh',
      payload: { refreshToken: target.refreshToken },
    });
    expect(refresh.statusCode).toBe(401);

    const lifted = await api('POST', `/admin/users/${target.user.id}/unsuspend`, admin.accessToken);
    expect(lifted.statusCode).toBe(200);
    expect(lifted.json().suspendedAt).toBeNull();

    const again = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: target.user.email, password: TEST_PASSWORD },
    });
    expect(again.statusCode).toBe(200);
  });

  it('refuses self-suspension, suspending an admin, a missing reason, and repeated suspensions', async () => {
    const admin = await adminSession();
    const otherAdmin = await adminSession();
    const target = await registerUser(app);

    expect((await suspend(admin.accessToken, admin.user.id)).statusCode).toBe(403);
    expect((await suspend(admin.accessToken, otherAdmin.user.id)).statusCode).toBe(403);

    const noReason = await api('POST', `/admin/users/${target.user.id}/suspend`, admin.accessToken, {});
    expect(noReason.statusCode).toBe(400);

    expect((await suspend(admin.accessToken, target.user.id)).statusCode).toBe(200);
    expect((await suspend(admin.accessToken, target.user.id)).statusCode).toBe(409);
    expect((await api('POST', `/admin/users/${randomUUID()}/suspend`, admin.accessToken, { reason: 'Test reason' })).statusCode).toBe(404);
  });

  it('hides rides from suspended drivers in search', async () => {
    const admin = await adminSession();
    const driver = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);
    const day = 400 + Math.floor(Math.random() * 300);
    const departure = istDateTime(day, 9);
    const ride = await publishRide(app, driver.accessToken, vehicle.id, { departureAt: departure.iso });
    const search = () => app.inject({ method: 'GET', url: `/api/v1/rides?${searchQuery({ date: departure.istDate })}` });

    expect(((await search()).json().results as { id: string }[]).map((item) => item.id)).toContain(ride.id);

    await suspend(admin.accessToken, driver.user.id);

    expect(((await search()).json().results as { id: string }[]).map((item) => item.id)).not.toContain(ride.id);
  });

  it('cancels a ride with a reason: passengers are told by their bookings, and the audit log records it', async () => {
    const admin = await adminSession();
    const driver = await registerUser(app);
    const passenger = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);
    const ride = await publishRide(app, driver.accessToken, vehicle.id);
    await app.inject({
      method: 'POST',
      url: `/api/v1/rides/${ride.id}/bookings`,
      headers: bearer(passenger.accessToken),
      payload: { seats: 1 },
    });

    const cancelled = await api('POST', `/admin/rides/${ride.id}/cancel`, admin.accessToken, {
      reason: 'Vehicle breakdown reported',
    });
    expect(cancelled.statusCode).toBe(200);
    expect(cancelled.json().status).toBe('cancelled');

    const mine = await api('GET', '/bookings/mine', passenger.accessToken);
    expect(mine.json().results.find((item: { rideId: string }) => item.rideId === ride.id).status).toBe('cancelled');

    expect((await api('POST', `/admin/rides/${ride.id}/cancel`, admin.accessToken, { reason: 'Again please' })).statusCode).toBe(409);
    expect((await api('POST', `/admin/rides/${ride.id}/cancel`, driver.accessToken, { reason: 'Not an admin' })).statusCode).toBe(403);

    const audit = await api('GET', '/admin/audit-log?limit=200', admin.accessToken);
    const entry = audit.json().results.find((item: { targetId: string }) => item.targetId === ride.id);
    expect(entry).toMatchObject({ action: 'ride.cancel', reason: 'Vehicle breakdown reported', adminEmail: admin.user.email });
  });

  it('cancels one booking and releases its seats', async () => {
    const admin = await adminSession();
    const driver = await registerUser(app);
    const passenger = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken, { seatCapacity: 3 });
    const ride = await publishRide(app, driver.accessToken, vehicle.id, { seatsOffered: 2 });
    const booking = (
      await app.inject({
        method: 'POST',
        url: `/api/v1/rides/${ride.id}/bookings`,
        headers: bearer(passenger.accessToken),
        payload: { seats: 1 },
      })
    ).json();
    expect(booking.ride.seatsAvailable).toBe(1);

    const cancelled = await api('POST', `/admin/bookings/${booking.id}/cancel`, admin.accessToken, { reason: 'Duplicate booking' });
    expect(cancelled.statusCode).toBe(200);
    expect(cancelled.json()).toMatchObject({ status: 'cancelled' });

    const detail = await app.inject({ method: 'GET', url: `/api/v1/rides/${ride.id}` });
    expect(detail.json().seatsAvailable).toBe(2);
  });

  it('adds makes and models to the catalog, refuses duplicates, and keeps "any model" makes model-free', async () => {
    const admin = await adminSession();
    const driver = await registerUser(app);
    const name = `Test Motors ${randomUUID().slice(0, 6)}`;

    const make = await api('POST', '/admin/vehicle-makes', admin.accessToken, { name });
    expect(make.statusCode).toBe(201);
    const makeId = make.json().id;

    expect((await api('POST', '/admin/vehicle-makes', admin.accessToken, { name: name.toUpperCase() })).statusCode).toBe(409);

    const model = await api('POST', `/admin/vehicle-makes/${makeId}/models`, admin.accessToken, { name: 'Model X' });
    expect(model.statusCode).toBe(201);
    expect((await api('POST', `/admin/vehicle-makes/${makeId}/models`, admin.accessToken, { name: 'model x' })).statusCode).toBe(409);

    const catalog = await app.inject({ method: 'GET', url: '/api/v1/vehicle-catalog' });
    const added = catalog.json().makes.find((item: { name: string }) => item.name === name);
    expect(added.models).toEqual(['Model X']);

    // A vehicle can now be registered with the new make and model
    const vehicle = await createVehicle(app, driver.accessToken, { make: name, model: 'Model X' });
    expect(vehicle.id).toEqual(expect.any(String));

    const anyModel = await api('POST', '/admin/vehicle-makes', admin.accessToken, {
      name: `Open ${randomUUID().slice(0, 6)}`,
      allowsAnyModel: true,
    });
    const refused = await api('POST', `/admin/vehicle-makes/${anyModel.json().id}/models`, admin.accessToken, { name: 'Anything' });
    expect(refused.statusCode).toBe(400);

    expect((await api('POST', '/admin/vehicle-makes', driver.accessToken, { name: 'Nope Motors' })).statusCode).toBe(403);
  });
});
