import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { loadEnv } from '../config/env.js';
import { seedVehicleCatalog } from '../modules/vehicles/vehicles.catalog.repository.js';
import { createDatabase } from './index.js';

// Applies pending SQL migrations from <server>/drizzle. Run with `npm run db:migrate`
// locally, or as a one-off container in docker-compose before the API starts.
const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

const env = loadEnv();
const database = createDatabase(env.DATABASE_URL);

try {
  await migrate(database.db, { migrationsFolder });
  // Safe on every deploy: only adds starting catalog entries that are missing
  await seedVehicleCatalog(database.db);
  console.log('Database migrations applied');
} catch (error) {
  console.error('Database migration failed', error);
  process.exitCode = 1;
} finally {
  await database.pool.end();
}
