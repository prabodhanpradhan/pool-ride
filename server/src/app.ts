import cors from '@fastify/cors';
import Fastify, { type FastifyInstance } from 'fastify';
import type { Env } from './config/env.js';
import { createDatabase } from './db/index.js';
import { createEmailSender, type EmailSender } from './email/email-sender.js';
import { registerAuthentication } from './plugins/authenticate.js';
import { registerDocs } from './plugins/docs.js';
import { registerErrorHandler } from './plugins/error-handler.js';
import { createAuthRoutes } from './modules/auth/auth.routes.js';
import { createAccessTokenService } from './modules/auth/auth.jwt.js';
import { AuthService } from './modules/auth/auth.service.js';
import { createBookingsRoutes } from './modules/bookings/bookings.routes.js';
import { BookingsService } from './modules/bookings/bookings.service.js';
import { createHealthRoutes } from './modules/health/health.routes.js';
import { createPlacesRoutes } from './modules/places/places.routes.js';
import { PhotonProvider } from './modules/places/providers/photon.provider.js';
import { PlacesService } from './modules/places/places.service.js';
import type { PlacesProvider } from './modules/places/places.types.js';
import { createRidesRoutes } from './modules/rides/rides.routes.js';
import { RidesService } from './modules/rides/rides.service.js';
import { createAdminRoutes } from './modules/admin/admin.routes.js';
import { AdminService } from './modules/admin/admin.service.js';
import { findUserById } from './modules/users/users.repository.js';
import { createUsersRoutes } from './modules/users/users.routes.js';
import { UsersService } from './modules/users/users.service.js';
import { createVehiclesRoutes } from './modules/vehicles/vehicles.routes.js';
import { VehiclesService } from './modules/vehicles/vehicles.service.js';

export const API_PREFIX = '/api/v1';

export type AppOverrides = {
  /** Replaces the default place data provider. Used by tests. */
  placesProvider?: PlacesProvider;
  /** Replaces the default email sender. Used by tests. */
  emailSender?: EmailSender;
};

/**
 * Builds the Fastify app without starting it, so tests can use app.inject().
 * Each feature lives in src/modules/<name>/ and is registered here under API_PREFIX.
 */
export async function buildApp(env: Env, overrides: AppOverrides = {}): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: env.LOG_LEVEL },
    trustProxy: env.TRUST_PROXY,
  });

  // Shared infrastructure
  const database = createDatabase(env.DATABASE_URL);
  const db = database.db;
  app.addHook('onClose', async () => {
    await database.pool.end();
  });

  await app.register(cors, { origin: env.CORS_ORIGIN.split(',').map((origin) => origin.trim()) });

  registerErrorHandler(app);
  await registerDocs(app);

  const tokens = createAccessTokenService({
    secret: env.JWT_SECRET,
    ttlMinutes: env.JWT_ACCESS_TTL_MINUTES,
  });
  // Every authenticated request re-reads the account, so suspensions and role changes apply immediately
  registerAuthentication(app, tokens, async (userId) => {
    const row = await findUserById(db, userId);
    return row ? { id: row.id, role: row.role, suspended: row.suspendedAt !== null } : undefined;
  });

  const emailSender = overrides.emailSender ?? createEmailSender(env, app.log);
  const placesProvider =
    overrides.placesProvider ??
    new PhotonProvider({
      baseUrl: env.PHOTON_BASE_URL,
      userAgent: env.PLACES_USER_AGENT,
      timeoutMs: env.PLACES_TIMEOUT_MS,
    });

  // Services
  const authService = new AuthService({
    db,
    tokens,
    email: emailSender,
    logger: app.log,
    refreshTokenTtlDays: env.REFRESH_TOKEN_TTL_DAYS,
    passwordResetTtlMinutes: env.PASSWORD_RESET_TTL_MINUTES,
    publicWebUrl: env.PUBLIC_WEB_URL,
  });
  const usersService = new UsersService(db);
  const vehiclesService = new VehiclesService(db);
  const placesService = new PlacesService(placesProvider, { cacheTtlSeconds: env.PLACES_CACHE_TTL_SECONDS });
  const ridesService = new RidesService(db);
  const bookingsService = new BookingsService(db);
  const adminService = new AdminService(db);

  // Feature modules
  await app.register(createHealthRoutes({ checkDatabase: database.checkHealth }), { prefix: API_PREFIX });
  await app.register(createAuthRoutes({ service: authService, rateLimitPerMinute: env.AUTH_RATE_LIMIT_PER_MINUTE }), {
    prefix: API_PREFIX,
  });
  await app.register(createUsersRoutes(usersService), { prefix: API_PREFIX });
  await app.register(createVehiclesRoutes(vehiclesService), { prefix: API_PREFIX });
  await app.register(
    createPlacesRoutes({ service: placesService, rateLimitPerMinute: env.PLACES_RATE_LIMIT_PER_MINUTE }),
    { prefix: API_PREFIX },
  );
  await app.register(createRidesRoutes(ridesService), { prefix: API_PREFIX });
  await app.register(createBookingsRoutes(bookingsService), { prefix: API_PREFIX });
  await app.register(createAdminRoutes(adminService), { prefix: API_PREFIX });

  return app;
}
