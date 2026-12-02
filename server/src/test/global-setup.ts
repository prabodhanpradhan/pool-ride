import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { createDatabase } from '../db/index.js';
import { seedVehicleCatalog } from '../modules/vehicles/vehicles.catalog.repository.js';

/**
 * Runs once before every test file. It brings TEST_DATABASE_URL up to date, so the test files
 * never migrate in parallel. Without TEST_DATABASE_URL the integration tests are skipped anyway.
 */
export default async function setup(): Promise<void> {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) return;

  const database = createDatabase(url);
  try {
    await migrate(database.db, { migrationsFolder: fileURLToPath(new URL('../../drizzle', import.meta.url)) });
    await seedVehicleCatalog(database.db);
  } finally {
    await database.pool.end();
  }
}
