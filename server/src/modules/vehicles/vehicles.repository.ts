import { and, asc, eq, gt } from 'drizzle-orm';
import type { DbOrTx } from '../../db/index.js';
import { rides } from '../rides/rides.table.js';
import { type NewVehicleRow, type VehicleRow, vehicles } from './vehicles.table.js';

export async function listVehiclesForOwner(db: DbOrTx, ownerId: string): Promise<VehicleRow[]> {
  return db.select().from(vehicles).where(eq(vehicles.ownerId, ownerId)).orderBy(asc(vehicles.createdAt));
}

/** Returns the vehicle only if it belongs to the owner. Other owners' vehicles look like they do not exist. */
export async function findVehicleForOwner(
  db: DbOrTx,
  ownerId: string,
  vehicleId: string,
): Promise<VehicleRow | undefined> {
  const [row] = await db
    .select()
    .from(vehicles)
    .where(and(eq(vehicles.id, vehicleId), eq(vehicles.ownerId, ownerId)))
    .limit(1);
  return row;
}

export async function insertVehicle(db: DbOrTx, values: NewVehicleRow): Promise<VehicleRow> {
  const [row] = await db.insert(vehicles).values(values).returning();
  if (!row) throw new Error('Insert into vehicles returned no row');
  return row;
}

export async function updateVehicle(
  db: DbOrTx,
  vehicleId: string,
  values: Partial<Omit<NewVehicleRow, 'id' | 'ownerId' | 'createdAt'>>,
): Promise<VehicleRow | undefined> {
  const [row] = await db
    .update(vehicles)
    .set({ ...values, updatedAt: new Date() })
    .where(eq(vehicles.id, vehicleId))
    .returning();
  return row;
}

export async function deleteVehicle(db: DbOrTx, vehicleId: string): Promise<void> {
  await db.delete(vehicles).where(eq(vehicles.id, vehicleId));
}

/** Counts this vehicle's rides that are still open and have not left yet. */
export async function countUpcomingOpenRides(db: DbOrTx, vehicleId: string, now: Date): Promise<number> {
  const rows = await db
    .select({ id: rides.id })
    .from(rides)
    .where(and(eq(rides.vehicleId, vehicleId), eq(rides.status, 'open'), gt(rides.departureAt, now)))
    .limit(1);
  return rows.length;
}
