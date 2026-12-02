import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../app.js';
import {
  TEST_DATABASE_URL,
  bearer,
  captureEmails,
  createVehicle,
  publishRide,
  randomPlate,
  registerUser,
  stubPlacesProvider,
  testEnv,
} from '../../test/helpers.js';

describe.skipIf(!TEST_DATABASE_URL)('vehicles (requires TEST_DATABASE_URL)', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildApp(testEnv(), { placesProvider: stubPlacesProvider, emailSender: captureEmails().sender });
  });

  afterAll(async () => {
    await app.close();
  });

  it('serves the catalog without authentication', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/vehicle-catalog' });

    expect(res.statusCode).toBe(200);
    const makes = res.json().makes.map((make: { name: string }) => make.name);
    expect(makes).toEqual(expect.arrayContaining(['Maruti Suzuki', 'Hyundai', 'Tata', 'Other']));
  });

  it('adds a vehicle with the canonical make and a normalized plate number', async () => {
    const session = await registerUser(app);
    const plate = randomPlate();
    const spaced = `${plate.slice(0, 2).toLowerCase()} ${plate.slice(2, 4)}-${plate.slice(4).toLowerCase()}`;

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/vehicles',
      headers: bearer(session.accessToken),
      payload: {
        make: 'hyundai',
        model: 'CRETA',
        year: 2023,
        color: 'Red',
        plateNumber: spaced,
        bodyType: 'suv',
        fuelType: 'diesel',
        seatCapacity: 5,
        hasAc: true,
      },
    });

    expect(res.statusCode).toBe(201);
    expect(res.json()).toMatchObject({ make: 'Hyundai', model: 'Creta', plateNumber: plate, seatCapacity: 5 });
  });

  it('rejects a model that is not in the catalog for that make', async () => {
    const session = await registerUser(app);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/vehicles',
      headers: bearer(session.accessToken),
      payload: {
        make: 'Tata',
        model: 'Dzire',
        year: 2022,
        color: 'Blue',
        plateNumber: randomPlate(),
        bodyType: 'sedan',
        fuelType: 'petrol',
        seatCapacity: 4,
        hasAc: true,
      },
    });

    expect(res.statusCode).toBe(400);
  });

  it('rejects a duplicate plate number with 409', async () => {
    const session = await registerUser(app);
    const plate = randomPlate();
    await createVehicle(app, session.accessToken, { plateNumber: plate });

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/vehicles',
      headers: bearer(session.accessToken),
      payload: {
        make: 'Honda',
        model: 'City',
        year: 2021,
        color: 'Grey',
        plateNumber: plate,
        bodyType: 'sedan',
        fuelType: 'petrol',
        seatCapacity: 4,
        hasAc: true,
      },
    });

    expect(res.statusCode).toBe(409);
  });

  it('lists only your own vehicles, and other owners get 404 for them', async () => {
    const owner = await registerUser(app);
    const other = await registerUser(app);
    const vehicle = await createVehicle(app, owner.accessToken);

    const mine = await app.inject({ method: 'GET', url: '/api/v1/vehicles', headers: bearer(owner.accessToken) });
    const theirs = await app.inject({
      method: 'GET',
      url: `/api/v1/vehicles/${vehicle.id}`,
      headers: bearer(other.accessToken),
    });

    expect(mine.json().vehicles.map((item: { id: string }) => item.id)).toContain(vehicle.id);
    expect(theirs.statusCode).toBe(404);
  });

  it('updates a vehicle and re-checks make and model together', async () => {
    const session = await registerUser(app);
    const vehicle = await createVehicle(app, session.accessToken);
    const headers = bearer(session.accessToken);

    const ok = await app.inject({
      method: 'PATCH',
      url: `/api/v1/vehicles/${vehicle.id}`,
      headers,
      payload: { color: 'Silver', hasAc: false },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json()).toMatchObject({ color: 'Silver', hasAc: false });

    // Changing only the make must still match the stored model (Dzire is not a Tata model)
    const mismatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/vehicles/${vehicle.id}`,
      headers,
      payload: { make: 'Tata' },
    });
    expect(mismatch.statusCode).toBe(400);
  });

  it('deletes a vehicle, but not while it is used by an open ride', async () => {
    const session = await registerUser(app);
    const headers = bearer(session.accessToken);
    const vehicle = await createVehicle(app, session.accessToken);
    await publishRide(app, session.accessToken, vehicle.id);

    const blocked = await app.inject({ method: 'DELETE', url: `/api/v1/vehicles/${vehicle.id}`, headers });
    expect(blocked.statusCode).toBe(409);

    const idle = await createVehicle(app, session.accessToken);
    const deleted = await app.inject({ method: 'DELETE', url: `/api/v1/vehicles/${idle.id}`, headers });
    expect(deleted.statusCode).toBe(204);

    const gone = await app.inject({ method: 'GET', url: `/api/v1/vehicles/${idle.id}`, headers });
    expect(gone.statusCode).toBe(404);
  });

  it('rejects a seat capacity outside 2 to 9', async () => {
    const session = await registerUser(app);

    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/vehicles',
      headers: bearer(session.accessToken),
      payload: {
        make: 'Mahindra',
        model: 'Bolero',
        year: 2020,
        color: 'White',
        plateNumber: randomPlate(),
        bodyType: 'suv',
        fuelType: 'diesel',
        seatCapacity: 12,
        hasAc: false,
      },
    });

    expect(res.statusCode).toBe(400);
  });
});
