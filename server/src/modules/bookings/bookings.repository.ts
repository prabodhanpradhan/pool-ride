import { and, eq, isNull, ne } from 'drizzle-orm';
import type { DbOrTx } from '../../db/index.js';
import { users } from '../users/users.table.js';
import { bookings, type BookingRow } from './bookings.table.js';

export async function insertBooking(
  db: DbOrTx,
  values: { rideId: string; passengerId: string; seats: number },
): Promise<BookingRow> {
  const [row] = await db.insert(bookings).values(values).returning();
  if (!row) throw new Error('Insert into bookings returned no row');
  return row;
}

export async function findBookingById(db: DbOrTx, bookingId: string): Promise<BookingRow | undefined> {
  const [row] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).limit(1);
  return row;
}

/** Locks the booking row. Lock the ride first (see BookingsService), then the booking. */
export async function lockBooking(db: DbOrTx, bookingId: string): Promise<BookingRow | undefined> {
  const [row] = await db.select().from(bookings).where(eq(bookings.id, bookingId)).for('update').limit(1);
  return row;
}

export async function findConfirmedBooking(
  db: DbOrTx,
  rideId: string,
  passengerId: string,
): Promise<BookingRow | undefined> {
  const [row] = await db
    .select()
    .from(bookings)
    .where(and(eq(bookings.rideId, rideId), eq(bookings.passengerId, passengerId), eq(bookings.status, 'confirmed')))
    .limit(1);
  return row;
}

export async function setBookingCancelled(db: DbOrTx, bookingId: string): Promise<void> {
  await db
    .update(bookings)
    .set({ status: 'cancelled', cancelledAt: new Date() })
    .where(and(eq(bookings.id, bookingId), ne(bookings.status, 'cancelled')));
}

/** Cancels every confirmed booking on a ride, for example when the driver cancels the ride. */
export async function cancelConfirmedBookingsForRide(db: DbOrTx, rideId: string): Promise<void> {
  await db
    .update(bookings)
    .set({ status: 'cancelled', cancelledAt: new Date() })
    .where(and(eq(bookings.rideId, rideId), eq(bookings.status, 'confirmed')));
}

export async function listBookingsForPassenger(db: DbOrTx, passengerId: string): Promise<BookingRow[]> {
  return db.select().from(bookings).where(eq(bookings.passengerId, passengerId));
}

export async function listConfirmedPassengers(db: DbOrTx, rideId: string) {
  return db
    .select({
      bookingId: bookings.id,
      seats: bookings.seats,
      passenger: { id: users.id, fullName: users.fullName, phone: users.phone },
    })
    .from(bookings)
    .innerJoin(users, eq(users.id, bookings.passengerId))
    .where(and(eq(bookings.rideId, rideId), eq(bookings.status, 'confirmed'), isNull(bookings.cancelledAt)));
}
