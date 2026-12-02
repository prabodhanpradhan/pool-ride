import { and, asc, eq, gte, gt, inArray, isNull, lt, sql, type SQL } from 'drizzle-orm';
import type { DbOrTx } from '../../db/index.js';
import { users } from '../users/users.table.js';
import { vehicles } from '../vehicles/vehicles.table.js';
import { type NewRideRow, type RideRow, rides } from './rides.table.js';

/** A ride joined with its driver and vehicle, the shape every ride response is built from. */
export type RideDetailRow = {
  ride: RideRow;
  driver: { id: string; fullName: string; phone: string | null };
  vehicle: { id: string; make: string; model: string; color: string; hasAc: boolean };
};

const rideDetailFields = {
  ride: rides,
  driver: { id: users.id, fullName: users.fullName, phone: users.phone },
  vehicle: {
    id: vehicles.id,
    make: vehicles.make,
    model: vehicles.model,
    color: vehicles.color,
    hasAc: vehicles.hasAc,
  },
};

function rideDetailQuery(db: DbOrTx) {
  return db
    .select(rideDetailFields)
    .from(rides)
    .innerJoin(users, eq(users.id, rides.driverId))
    .innerJoin(vehicles, eq(vehicles.id, rides.vehicleId));
}

export async function insertRide(db: DbOrTx, values: NewRideRow): Promise<RideRow> {
  const [row] = await db.insert(rides).values(values).returning();
  if (!row) throw new Error('Insert into rides returned no row');
  return row;
}

export async function findRideDetail(db: DbOrTx, rideId: string): Promise<RideDetailRow | undefined> {
  const [row] = await rideDetailQuery(db).where(eq(rides.id, rideId)).limit(1);
  return row;
}

export async function listRideDetailsByDriver(db: DbOrTx, driverId: string): Promise<RideDetailRow[]> {
  return rideDetailQuery(db).where(eq(rides.driverId, driverId)).orderBy(asc(rides.departureAt));
}

export async function listRideDetailsByIds(db: DbOrTx, rideIds: string[]): Promise<RideDetailRow[]> {
  if (rideIds.length === 0) return [];
  return rideDetailQuery(db).where(inArray(rides.id, rideIds));
}

/** Locks the ride row until the surrounding transaction ends, so seat counts stay correct under concurrency. */
export async function lockRide(db: DbOrTx, rideId: string): Promise<RideRow | undefined> {
  const [row] = await db.select().from(rides).where(eq(rides.id, rideId)).for('update').limit(1);
  return row;
}

export async function adjustSeatsAvailable(db: DbOrTx, rideId: string, delta: number): Promise<void> {
  await db
    .update(rides)
    .set({ seatsAvailable: sql`${rides.seatsAvailable} + ${delta}`, updatedAt: new Date() })
    .where(eq(rides.id, rideId));
}

export async function setRideCancelled(db: DbOrTx, rideId: string): Promise<void> {
  await db.update(rides).set({ status: 'cancelled', updatedAt: new Date() }).where(eq(rides.id, rideId));
}

export type RideSearchFilter = {
  origin: { latitude: number; longitude: number };
  destination: { latitude: number; longitude: number };
  radiusMeters: number;
  seats: number;
  now: Date;
  /** Departures within this window (start inclusive, end exclusive) */
  departureWindow?: { start: Date; end: Date };
  limit: number;
};

/** Open rides whose start is near the pickup and whose end is near the drop-off. */
export async function searchOpenRides(db: DbOrTx, filter: RideSearchFilter): Promise<RideDetailRow[]> {
  const originPoint = pointSql(filter.origin.longitude, filter.origin.latitude);
  const destinationPoint = pointSql(filter.destination.longitude, filter.destination.latitude);

  const conditions: SQL[] = [
    eq(rides.status, 'open'),
    // Rides from suspended drivers stay hidden from search, even though the drivers' own bookings are untouched
    isNull(users.suspendedAt),
    gt(rides.departureAt, filter.now),
    gte(rides.seatsAvailable, filter.seats),
    sql`ST_DWithin(${rides.originLocation}, ${originPoint}, ${filter.radiusMeters})`,
    sql`ST_DWithin(${rides.destinationLocation}, ${destinationPoint}, ${filter.radiusMeters})`,
  ];
  if (filter.departureWindow) {
    conditions.push(gte(rides.departureAt, filter.departureWindow.start));
    conditions.push(lt(rides.departureAt, filter.departureWindow.end));
  }

  return rideDetailQuery(db).where(and(...conditions)).orderBy(asc(rides.departureAt)).limit(filter.limit);
}

/** Geography point literal for the given longitude and latitude. */
function pointSql(longitude: number, latitude: number): SQL {
  return sql`ST_SetSRID(ST_MakePoint(${longitude}, ${latitude}), 4326)::geography`;
}
