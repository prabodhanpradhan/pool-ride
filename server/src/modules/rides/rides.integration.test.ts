import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import {
  ELECTRONIC_CITY,
  TEST_DATABASE_URL,
  WHITEFIELD,
  bearer,
  captureEmails,
  createVehicle,
  istDateTime,
  pointOf,
  publishRide,
  registerUser,
  stubPlacesProvider,
  testEnv,
} from '../../test/helpers.js';

describe.skipIf(!TEST_DATABASE_URL)('rides (requires TEST_DATABASE_URL)', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp(testEnv(), { placesProvider: stubPlacesProvider, emailSender: captureEmails().sender });
  });

  afterAll(async () => {
    await app.close();
  });

  const searchQuery = (extra: Record<string, string> = {}) =>
    new URLSearchParams({
      originLat: String(WHITEFIELD.latitude),
      originLon: String(WHITEFIELD.longitude),
      destinationLat: String(ELECTRONIC_CITY.latitude),
      destinationLon: String(ELECTRONIC_CITY.longitude),
      ...extra,
    }).toString();

  it('publishes a ride with the driver phone visible to the driver only', async () => {
    const driver = await registerUser(app, { phone: '9876500010' });
    const vehicle = await createVehicle(app, driver.accessToken);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/rides',
      headers: bearer(driver.accessToken),
      payload: {
        vehicleId: vehicle.id,
        origin: pointOf(WHITEFIELD),
        destination: pointOf(ELECTRONIC_CITY),
        departureAt: istDateTime(3, 9).iso,
        pricePerSeat: 300,
        seatsOffered: 3,
        notes: 'AC on, one bag each',
      },
    });

    expect(res.statusCode).toBe(201);
    const ride = res.json();
    expect(ride).toMatchObject({
      status: 'open',
      seatsOffered: 3,
      seatsAvailable: 3,
      driverPhone: '+919876500010',
      origin: { placeId: WHITEFIELD.id, name: 'Whitefield' },
    });
  });

  it('refuses more seats than the vehicle can offer (the driver takes one)', async () => {
    const driver = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken, { seatCapacity: 4 });

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/rides',
      headers: bearer(driver.accessToken),
      payload: {
        vehicleId: vehicle.id,
        origin: pointOf(WHITEFIELD),
        destination: pointOf(ELECTRONIC_CITY),
        departureAt: istDateTime(3, 9).iso,
        pricePerSeat: 300,
        seatsOffered: 4,
      },
    });

    expect(res.statusCode).toBe(400);
    expect(res.json().error.message).toMatch(/at most 3/);
  });

  it('refuses a departure in the past and a vehicle you do not own', async () => {
    const driver = await registerUser(app);
    const stranger = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);

    const past = await app.inject({
      method: 'POST',
      url: '/api/v1/rides',
      headers: bearer(driver.accessToken),
      payload: {
        vehicleId: vehicle.id,
        origin: pointOf(WHITEFIELD),
        destination: pointOf(ELECTRONIC_CITY),
        departureAt: '2020-01-01T10:00:00+05:30',
        pricePerSeat: 300,
        seatsOffered: 2,
      },
    });
    const notMine = await app.inject({
      method: 'POST',
      url: '/api/v1/rides',
      headers: bearer(stranger.accessToken),
      payload: {
        vehicleId: vehicle.id,
        origin: pointOf(WHITEFIELD),
        destination: pointOf(ELECTRONIC_CITY),
        departureAt: istDateTime(3, 9).iso,
        pricePerSeat: 300,
        seatsOffered: 2,
      },
    });

    expect(past.statusCode).toBe(400);
    expect(notMine.statusCode).toBe(404);
  });

  it('search finds a ride near both ends, and hides the driver phone', async () => {
    // A random far-off day keeps this ride inside the 50-result limit, even when the database holds many test rides
    const day = 400 + Math.floor(Math.random() * 300);
    const departure = istDateTime(day, 10);
    const driver = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);
    const ride = await publishRide(app, driver.accessToken, vehicle.id, { departureAt: departure.iso });

    const res = await app.inject({ method: 'GET', url: `/api/v1/rides?${searchQuery({ date: departure.istDate })}` });

    expect(res.statusCode).toBe(200);
    const match = res.json().results.find((item: { id: string }) => item.id === ride.id);
    expect(match).toBeDefined();
    expect(match.driverPhone).toBeNull();
  });

  it('search excludes rides whose drop-off is far from the requested drop-off', async () => {
    const driver = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);
    const ride = await publishRide(app, driver.accessToken, vehicle.id);

    // Mysuru is far away, so the Electronic City ride should not match
    const res = await app.inject({
      method: 'GET',
      url: `/api/v1/rides?${searchQuery({ destinationLat: '12.2958', destinationLon: '76.6394' })}`,
    });

    expect(res.json().results.map((item: { id: string }) => item.id)).not.toContain(ride.id);
  });

  it('search filters by IST date', async () => {
    const driver = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);
    const departure = istDateTime(5, 8);
    const ride = await publishRide(app, driver.accessToken, vehicle.id, { departureAt: departure.iso });

    const onDay = await app.inject({ method: 'GET', url: `/api/v1/rides?${searchQuery({ date: departure.istDate })}` });
    const otherDay = await app.inject({
      method: 'GET',
      url: `/api/v1/rides?${searchQuery({ date: '2030-01-01' })}`,
    });

    expect(onDay.json().results.map((item: { id: string }) => item.id)).toContain(ride.id);
    expect(otherDay.json().results.map((item: { id: string }) => item.id)).not.toContain(ride.id);
  });

  it('search rejects a date that does not exist', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/v1/rides?${searchQuery({ date: '2030-02-31' })}` });
    expect(res.statusCode).toBe(400);
  });

  it('shows the driver phone to a confirmed passenger but not to a stranger', async () => {
    const driver = await registerUser(app, { phone: '9876500020' });
    const passenger = await registerUser(app);
    const stranger = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);
    const ride = await publishRide(app, driver.accessToken, vehicle.id);

    const before = await app.inject({ method: 'GET', url: `/api/v1/rides/${ride.id}`, headers: bearer(passenger.accessToken) });
    expect(before.json().driverPhone).toBeNull();

    await app.inject({
      method: 'POST',
      url: `/api/v1/rides/${ride.id}/bookings`,
      headers: bearer(passenger.accessToken),
      payload: { seats: 1 },
    });

    const asPassenger = await app.inject({
      method: 'GET',
      url: `/api/v1/rides/${ride.id}`,
      headers: bearer(passenger.accessToken),
    });
    const asStranger = await app.inject({
      method: 'GET',
      url: `/api/v1/rides/${ride.id}`,
      headers: bearer(stranger.accessToken),
    });

    expect(asPassenger.json().driverPhone).toBe('+919876500020');
    expect(asStranger.json().driverPhone).toBeNull();
  });

  it('lists your rides as the driver', async () => {
    const driver = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);
    const ride = await publishRide(app, driver.accessToken, vehicle.id);

    const res = await app.inject({ method: 'GET', url: '/api/v1/rides/mine', headers: bearer(driver.accessToken) });

    expect(res.json().results.map((item: { id: string }) => item.id)).toContain(ride.id);
  });

  it('cancelling a ride cancels its bookings, and only the driver can cancel', async () => {
    const driver = await registerUser(app);
    const passenger = await registerUser(app);
    const vehicle = await createVehicle(app, driver.accessToken);
    const ride = await publishRide(app, driver.accessToken, vehicle.id);
    const booking = await app.inject({
      method: 'POST',
      url: `/api/v1/rides/${ride.id}/bookings`,
      headers: bearer(passenger.accessToken),
      payload: { seats: 1 },
    });
    expect(booking.statusCode).toBe(201);

    const notDriver = await app.inject({
      method: 'POST',
      url: `/api/v1/rides/${ride.id}/cancel`,
      headers: bearer(passenger.accessToken),
    });
    expect(notDriver.statusCode).toBe(403);

    const cancelled = await app.inject({
      method: 'POST',
      url: `/api/v1/rides/${ride.id}/cancel`,
      headers: bearer(driver.accessToken),
    });
    expect(cancelled.statusCode).toBe(200);
    expect(cancelled.json().status).toBe('cancelled');

    const myBookings = await app.inject({
      method: 'GET',
      url: '/api/v1/bookings/mine',
      headers: bearer(passenger.accessToken),
    });
    const mine = myBookings.json().results.find((item: { rideId: string }) => item.rideId === ride.id);
    expect(mine.status).toBe('cancelled');

    const again = await app.inject({
      method: 'POST',
      url: `/api/v1/rides/${ride.id}/cancel`,
      headers: bearer(driver.accessToken),
    });
    expect(again.statusCode).toBe(409);
  });
});
