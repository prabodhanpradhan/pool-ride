import { eq } from 'drizzle-orm';
import { loadEnv } from '../config/env.js';
import { hashPassword } from '../lib/password.js';
import { users } from '../modules/users/users.table.js';
import { vehicles } from '../modules/vehicles/vehicles.table.js';
import { createDatabase } from './index.js';

// Demo accounts for local development and demos. Never run against a production database.
// Safe to run again: existing accounts are left alone (the admin role is re-applied).
const DEMO_PASSWORD = 'Demo@12345';

const demoUsers = [
  {
    email: 'admin@poolride.local',
    password: 'Admin@12345',
    fullName: 'Platform Admin',
    phone: null,
    role: 'admin' as const,
  },
  {
    email: 'driver@poolride.local',
    password: DEMO_PASSWORD,
    fullName: 'Demo Driver',
    phone: '+919000000001',
    role: 'user' as const,
  },
  {
    email: 'passenger@poolride.local',
    password: DEMO_PASSWORD,
    fullName: 'Demo Passenger',
    phone: '+919000000002',
    role: 'user' as const,
  },
];

const env = loadEnv();
if (env.NODE_ENV === 'production') {
  console.error('The demo seed does not run in production');
  process.exit(1);
}

const database = createDatabase(env.DATABASE_URL);

try {
  for (const demo of demoUsers) {
    await database.db
      .insert(users)
      .values({
        email: demo.email,
        passwordHash: await hashPassword(demo.password),
        fullName: demo.fullName,
        phone: demo.phone,
        role: demo.role,
      })
      .onConflictDoNothing({ target: users.email });

    if (demo.role === 'admin') {
      await database.db.update(users).set({ role: 'admin' }).where(eq(users.email, demo.email));
    }
  }

  const [driver] = await database.db.select().from(users).where(eq(users.email, 'driver@poolride.local')).limit(1);
  if (driver) {
    await database.db
      .insert(vehicles)
      .values({
        ownerId: driver.id,
        make: 'Maruti Suzuki',
        model: 'Swift',
        year: 2022,
        color: 'Red',
        plateNumber: 'KA01DM1001',
        bodyType: 'hatchback',
        fuelType: 'petrol',
        seatCapacity: 4,
        hasAc: true,
      })
      .onConflictDoNothing({ target: vehicles.plateNumber });
  }

  console.log('Demo accounts ready:');
  for (const demo of demoUsers) {
    console.log(`  ${demo.role.padEnd(5)}  ${demo.email}  /  ${demo.password}`);
  }
} catch (error) {
  console.error('Demo seed failed', error);
  process.exitCode = 1;
} finally {
  await database.pool.end();
}
