import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import {
  TEST_DATABASE_URL,
  bearer,
  captureEmails,
  createVehicle,
  publishRide,
  registerUser,
  stubPlacesProvider,
  testEnv,
} from '../../test/helpers.js';

describe.skipIf(!TEST_DATABASE_URL)('bookings (requires TEST_DATABASE_URL)', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp(testEnv(), { placesProvider: stubPlacesProvider, emailSender: captureEmails().sender });
  });

  afterAll(async () => {
    await app.close();
  });

  /** A ride with `seats` passenger seats, published by a fresh driver. */
  async function openRide(seats: number) {
    const driver = await registerUser(app, { phone: '9876500030' });
    // A 2-seat vehicle offers at most 1 seat (the driver takes one), so a 3-seat car is used for more
    const vehicle = await createVehicle(app, driver.accessToken, { seatCapacity: seats + 1 });
    const ride = await publishRide(app, driver.accessToken, vehicle.id, { seatsOffered: seats });
    return { driver, ride };
  }

  const book = (token: string, rideId: string, seats = 1) =>
    app.inject({
      method: 'POST',
      url: `/api/v1/rides/${rideId}/bookings`,
      headers: bearer(token),
      payload: { seats },
    });

  it('books seats, confirms immediately and reduces the seats left', async () => {
    const { ride } = await openRide(3);
    const passenger = await registerUser(app);

    const res = await book(passenger.accessToken, ride.id, 2);

    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ status: 'confirmed', seats: 2, rideId: ride.id });
    expect(res.json().ride.seatsAvailable).toBe(1);
    expect(res.json().ride.driverPhone).toBe('+919876500030');
  });

  it('refuses to book more seats than are left', async () => {
    const { ride } = await openRide(2);
    const passenger = await registerUser(app);

    const res = await book(passenger.accessToken, ride.id, 3);

    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'CONFLICT' } });
  });

  it('refuses a driver booking their own ride', async () => {
    const { driver, ride } = await openRide(2);

    const res = await book(driver.accessToken, ride.id, 1);

    expect(res.statusCode).toBe(403);
  });

  it('refuses a second active booking by the same passenger on the same ride', async () => {
    const { ride } = await openRide(3);
    const passenger = await registerUser(app);

    expect((await book(passenger.accessToken, ride.id, 1)).statusCode).toBe(201);
    const again = await book(passenger.accessToken, ride.id, 1);

    expect(again.statusCode).toBe(409);
  });

  it('never oversells: concurrent requests for the last seat produce exactly one booking', async () => {
    const { ride } = await openRide(1);
    const passengers = await Promise.all([registerUser(app), registerUser(app), registerUser(app)]);

    const results = await Promise.all(passengers.map((passenger) => book(passenger.accessToken, ride.id, 1)));
    const statuses = results.map((res) => res.statusCode).sort();

    expect(statuses).toEqual([201, 409, 409]);

    const detail = await app.inject({ method: 'GET', url: `/api/v1/rides/${ride.id}` });
    expect(detail.json().seatsAvailable).toBe(0);
  });

  it('cancelling a booking releases the seats, and only the passenger can cancel it', async () => {
    const { ride } = await openRide(2);
    const passenger = await registerUser(app);
    const other = await registerUser(app);
    const booked = (await book(passenger.accessToken, ride.id, 2)).json();

    const notOwner = await app.inject({
      method: 'POST',
      url: `/api/v1/bookings/${booked.id}/cancel`,
      headers: bearer(other.accessToken),
    });
    expect(notOwner.statusCode).toBe(403);

    const cancelled = await app.inject({
      method: 'POST',
      url: `/api/v1/bookings/${booked.id}/cancel`,
      headers: bearer(passenger.accessToken),
    });
    expect(cancelled.statusCode).toBe(200);
    expect(cancelled.json()).toMatchObject({ status: 'cancelled', cancelledAt: expect.any(String) });
    expect(cancelled.json().ride.driverPhone).toBeNull();

    const detail = await app.inject({ method: 'GET', url: `/api/v1/rides/${ride.id}` });
    expect(detail.json().seatsAvailable).toBe(2);

    const twice = await app.inject({
      method: 'POST',
      url: `/api/v1/bookings/${booked.id}/cancel`,
      headers: bearer(passenger.accessToken),
    });
    expect(twice.statusCode).toBe(409);
  });

  it('the driver sees passenger contact details, and passengers cannot', async () => {
    const { driver, ride } = await openRide(3);
    const passenger = await registerUser(app, { phone: '9876500040' });
    await book(passenger.accessToken, ride.id, 1);

    const asDriver = await app.inject({
      method: 'GET',
      url: `/api/v1/rides/${ride.id}/bookings`,
      headers: bearer(driver.accessToken),
    });
    const asPassenger = await app.inject({
      method: 'GET',
      url: `/api/v1/rides/${ride.id}/bookings`,
      headers: bearer(passenger.accessToken),
    });

    expect(asDriver.statusCode).toBe(200);
    expect(asDriver.json().results).toEqual([
      expect.objectContaining({ seats: 1, passenger: expect.objectContaining({ phone: '+919876500040' }) }),
    ]);
    expect(asPassenger.statusCode).toBe(403);
  });

  it('lists your bookings with their rides', async () => {
    const { ride } = await openRide(2);
    const passenger = await registerUser(app);
    await book(passenger.accessToken, ride.id, 1);

    const res = await app.inject({
      method: 'GET',
      url: '/api/v1/bookings/mine',
      headers: bearer(passenger.accessToken),
    });

    expect(res.statusCode).toBe(200);
    expect(res.json().results).toEqual([
      expect.objectContaining({ rideId: ride.id, status: 'confirmed', ride: expect.objectContaining({ id: ride.id }) }),
    ]);
  });
});
