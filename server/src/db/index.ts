import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

export type DatabaseHealth = {
  status: 'up' | 'down';
  postgisVersion: string | null;
};

/**
 * Creates the PostgreSQL connection pool and the Drizzle client.
 * Tables live in src/modules/<name>/<name>.table.ts and are re-exported from src/db/schema.ts.
 */
export function createDatabase(connectionString: string) {
  const pool = new Pool({
    connectionString,
    max: 10,
    connectionTimeoutMillis: 3000,
  });
  const db = drizzle(pool);

  /** Verifies the connection and that PostGIS is installed. Never throws. */
  async function checkHealth(): Promise<DatabaseHealth> {
    try {
      const result = await pool.query<{ postgis_version: string | null }>(
        `select (select extversion from pg_extension where extname = 'postgis') as postgis_version`,
      );
      return { status: 'up', postgisVersion: result.rows[0]?.postgis_version ?? null };
    } catch {
      return { status: 'down', postgisVersion: null };
    }
  }

  return { db, pool, checkHealth };
}

export type Database = ReturnType<typeof createDatabase>;
/** The Drizzle client, or a transaction started from it. Repositories accept either. */
export type Db = Database['db'];
export type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
export type DbOrTx = Db | Tx;
