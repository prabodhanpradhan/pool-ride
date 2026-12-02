import { pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from '../users/users.table.js';

/**
 * Audit log of everything an admin changed. Rows are never updated or deleted.
 * target_id is not a foreign key on purpose: it can point at a user, ride, booking or catalog entry.
 */
export const adminActions = pgTable('admin_actions', {
  id: uuid('id').primaryKey().defaultRandom(),
  adminId: uuid('admin_id')
    .notNull()
    .references(() => users.id),
  /** For example: user.suspend, ride.cancel, booking.cancel, vehicle_make.create */
  action: text('action').notNull(),
  targetType: text('target_type').notNull(),
  targetId: text('target_id').notNull(),
  reason: text('reason'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type AdminActionRow = typeof adminActions.$inferSelect;
