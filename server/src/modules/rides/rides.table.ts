import { sql } from 'drizzle-orm';
import {
  check,
  customType,
  doublePrecision,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from '../users/users.table.js';
import { vehicles } from '../vehicles/vehicles.table.js';

/** PostGIS geography point (WGS 84). Searches by distance in metres use the spatial index. */
const geographyPoint = customType<{ data: string }>({
  dataType() {
    return 'geography(Point, 4326)';
  },
});

export const rideStatusEnum = pgEnum('ride_status', ['open', 'cancelled']);

export const rides = pgTable(
  'rides',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    driverId: uuid('driver_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    vehicleId: uuid('vehicle_id')
      .notNull()
      .references(() => vehicles.id, { onDelete: 'restrict' }),

    // Pickup and drop-off are copied from the place search result, so the ride keeps its
    // route even if the place provider changes later.
    originPlaceId: text('origin_place_id').notNull(),
    originName: text('origin_name').notNull(),
    originDisplayName: text('origin_display_name').notNull(),
    originLatitude: doublePrecision('origin_latitude').notNull(),
    originLongitude: doublePrecision('origin_longitude').notNull(),
    originLocation: geographyPoint('origin_location').generatedAlwaysAs(
      sql`ST_SetSRID(ST_MakePoint(origin_longitude, origin_latitude), 4326)::geography`,
    ),

    destinationPlaceId: text('destination_place_id').notNull(),
    destinationName: text('destination_name').notNull(),
    destinationDisplayName: text('destination_display_name').notNull(),
    destinationLatitude: doublePrecision('destination_latitude').notNull(),
    destinationLongitude: doublePrecision('destination_longitude').notNull(),
    destinationLocation: geographyPoint('destination_location').generatedAlwaysAs(
      sql`ST_SetSRID(ST_MakePoint(destination_longitude, destination_latitude), 4326)::geography`,
    ),

    departureAt: timestamp('departure_at', { withTimezone: true }).notNull(),
    /** Price per seat in INR */
    pricePerSeat: integer('price_per_seat').notNull(),
    seatsOffered: integer('seats_offered').notNull(),
    seatsAvailable: integer('seats_available').notNull(),
    status: rideStatusEnum('status').notNull().default('open'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('rides_origin_location_idx').using('gist', table.originLocation),
    index('rides_destination_location_idx').using('gist', table.destinationLocation),
    index('rides_departure_idx').on(table.departureAt),
    index('rides_driver_idx').on(table.driverId),
    check('rides_seats_range', sql`${table.seatsAvailable} >= 0 and ${table.seatsAvailable} <= ${table.seatsOffered}`),
    check('rides_price_non_negative', sql`${table.pricePerSeat} >= 0`),
  ],
);

export type RideRow = typeof rides.$inferSelect;
export type NewRideRow = typeof rides.$inferInsert;
