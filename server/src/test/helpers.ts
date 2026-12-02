import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { expect } from 'vitest';
import { createDatabase } from '../db/index.js';
import { loadEnv, type Env } from '../config/env.js';
import { users } from '../modules/users/users.table.js';
import type { EmailMessage, EmailSender } from '../email/email-sender.js';
import type { Place, PlacesProvider } from '../modules/places/places.types.js';

/** Set this to run the integration tests against a real PostgreSQL with PostGIS. */
export const TEST_DATABASE_URL = process.env.TEST_DATABASE_URL;

export const TEST_PASSWORD = 'Passw0rd!';

/** Config for tests: silent logs, and rate limits high enough that one test file never hits them. */
export function testEnv(overrides: Record<string, string> = {}): Env {
  return loadEnv({
    LOG_LEVEL: 'silent',
    AUTH_RATE_LIMIT_PER_MINUTE: '100000',
    PLACES_RATE_LIMIT_PER_MINUTE: '100000',
    DATABASE_URL: TEST_DATABASE_URL ?? 'postgres://poolride:poolride@127.0.0.1:1/poolride',
    ...overrides,
  });
}

/** Keeps every email in memory so tests can read reset links. */
export function captureEmails(): { sender: EmailSender; messages: EmailMessage[] } {
  const messages: EmailMessage[] = [];
  return {
    messages,
    sender: {
      async send(message) {
        messages.push(message);
      },
    },
  };
}

/** Place data without any network calls. */
export const stubPlacesProvider: PlacesProvider = {
  async search() {
    return [];
  },
  async reverse() {
    return null;
  },
};

export const WHITEFIELD: Place = {
  id: 'N-whitefield',
  name: 'Whitefield',
  displayName: 'Whitefield, Karnataka, India',
  placeType: 'suburb',
  locality: null,
  district: null,
  city: null,
  state: 'Karnataka',
  country: 'India',
  countryCode: 'IN',
  latitude: 12.9698,
  longitude: 77.75,
};

export const ELECTRONIC_CITY: Place = {
  id: 'N-electronic-city',
  name: 'Electronic City',
  displayName: 'Electronic City, Karnataka, India',
  placeType: 'suburb',
  locality: null,
  district: null,
  city: null,
  state: 'Karnataka',
  country: 'India',
  countryCode: 'IN',
  latitude: 12.8456,
  longitude: 77.6603,
};

export type AuthBody = {
  user: { id: string; email: string; fullName: string; phone: string | null };
  accessToken: string;
  refreshToken: string;
};

/** Registers a user with a unique email and returns the session. */
export async function registerUser(
  app: FastifyInstance,
  overrides: Record<string, unknown> = {},
): Promise<AuthBody> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/auth/register',
    payload: {
      email: `user-${randomUUID()}@example.test`,
      password: TEST_PASSWORD,
      fullName: 'Test Passenger',
      phone: '9876500001',
      ...overrides,
    },
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json<AuthBody>();
}

/** Gives an existing account the admin role. Tests use this instead of relying on the demo seed. */
export async function promoteToAdmin(email: string): Promise<void> {
  if (!TEST_DATABASE_URL) throw new Error('promoteToAdmin needs TEST_DATABASE_URL');
  const database = createDatabase(TEST_DATABASE_URL);
  try {
    await database.db.update(users).set({ role: 'admin' }).where(eq(users.email, email));
  } finally {
    await database.pool.end();
  }
}

export function bearer(token: string): { authorization: string } {
  return { authorization: `Bearer ${token}` };
}

/** Random registration number in the valid format, so repeated test runs do not collide. */
export function randomPlate(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `TS09${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${String.fromCharCode(65 + Math.floor(Math.random() * 26))}${digits}`;
}

export async function createVehicle(
  app: FastifyInstance,
  token: string,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; seatCapacity: number }> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/vehicles',
    headers: bearer(token),
    payload: {
      make: 'Maruti Suzuki',
      model: 'Dzire',
      year: 2022,
      color: 'White',
      plateNumber: randomPlate(),
      bodyType: 'sedan',
      fuelType: 'petrol',
      seatCapacity: 4,
      hasAc: true,
      ...overrides,
    },
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json();
}

/** Date-time in India Standard Time, `days` from now, at the given IST hour. */
export function istDateTime(days: number, hour: number): { iso: string; istDate: string } {
  const base = new Date(Date.now() + days * 24 * 60 * 60 * 1000 + 5.5 * 60 * 60 * 1000);
  const istDate = base.toISOString().slice(0, 10);
  return { iso: `${istDate}T${String(hour).padStart(2, '0')}:00:00+05:30`, istDate };
}

export async function publishRide(
  app: FastifyInstance,
  token: string,
  vehicleId: string,
  overrides: Record<string, unknown> = {},
): Promise<{ id: string; driverPhone: string | null; seatsAvailable: number }> {
  const res = await app.inject({
    method: 'POST',
    url: '/api/v1/rides',
    headers: bearer(token),
    payload: {
      vehicleId,
      origin: pointOf(WHITEFIELD),
      destination: pointOf(ELECTRONIC_CITY),
      departureAt: istDateTime(3, 10).iso,
      pricePerSeat: 250,
      seatsOffered: 2,
      ...overrides,
    },
  });
  expect(res.statusCode, res.body).toBe(201);
  return res.json();
}

export function pointOf(place: Place) {
  return {
    placeId: place.id,
    name: place.name,
    displayName: place.displayName,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}
