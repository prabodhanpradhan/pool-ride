import { sql } from 'drizzle-orm';
import { check, index, integer, pgEnum, pgTable, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';
import { rides } from '../rides/rides.table.js';
import { users } from '../users/users.table.js';

export const bookingStatusEnum = pgEnum('booking_status', ['confirmed', 'cancelled']);

export const bookings = pgTable(
  'bookings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    rideId: uuid('ride_id')
      .notNull()
      .references(() => rides.id, { onDelete: 'cascade' }),
    passengerId: uuid('passenger_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    seats: integer('seats').notNull(),
    status: bookingStatusEnum('status').notNull().default('confirmed'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
  },
  (table) => [
    // A passenger can hold one confirmed booking per ride. Cancelled rows do not count.
    uniqueIndex('bookings_one_confirmed_per_passenger')
      .on(table.rideId, table.passengerId)
      .where(sql`${table.status} = 'confirmed'`),
    index('bookings_passenger_idx').on(table.passengerId),
    check('bookings_seats_positive', sql`${table.seats} > 0`),
  ],
);

export type BookingRow = typeof bookings.$inferSelect;
