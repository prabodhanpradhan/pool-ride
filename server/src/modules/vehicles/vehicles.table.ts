import { sql } from 'drizzle-orm';
import { boolean, check, index, integer, pgEnum, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { users } from '../users/users.table.js';

export const bodyTypeEnum = pgEnum('body_type', ['hatchback', 'sedan', 'suv', 'muv', 'van', 'pickup']);
export const fuelTypeEnum = pgEnum('fuel_type', ['petrol', 'diesel', 'cng', 'electric', 'hybrid']);

export const vehicles = pgTable(
  'vehicles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    make: text('make').notNull(),
    model: text('model').notNull(),
    year: integer('year').notNull(),
    color: text('color').notNull(),
    /** Normalized: upper case, no spaces or hyphens */
    plateNumber: text('plate_number').notNull().unique(),
    bodyType: bodyTypeEnum('body_type').notNull(),
    fuelType: fuelTypeEnum('fuel_type').notNull(),
    /** Total seats, including the driver's */
    seatCapacity: integer('seat_capacity').notNull(),
    hasAc: boolean('has_ac').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('vehicles_owner_idx').on(table.ownerId),
    check('vehicles_seat_capacity_range', sql`${table.seatCapacity} between 2 and 9`),
  ],
);

export type VehicleRow = typeof vehicles.$inferSelect;
export type NewVehicleRow = typeof vehicles.$inferInsert;

/** Makes shown in the vehicle picker. Admins add to this list; "Other" accepts any model name. */
export const vehicleMakes = pgTable('vehicle_makes', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
  allowsAnyModel: boolean('allows_any_model').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const vehicleModels = pgTable(
  'vehicle_models',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    makeId: uuid('make_id')
      .notNull()
      .references(() => vehicleMakes.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique('vehicle_models_make_name_unique').on(table.makeId, table.name)],
);

export type VehicleMakeRow = typeof vehicleMakes.$inferSelect;
export type VehicleModelRow = typeof vehicleModels.$inferSelect;
