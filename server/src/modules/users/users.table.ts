import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['user', 'admin']);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  /** Stored in lower case. Unique across accounts. */
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash').notNull(),
  fullName: text('full_name').notNull(),
  /** Normalized to +91XXXXXXXXXX. Shared only with drivers and passengers who have a confirmed booking. */
  phone: text('phone'),
  bio: text('bio'),
  /** Admins can manage accounts and rides across the platform. Granted only by the seed or a database change. */
  role: userRole('role').notNull().default('user'),
  /** Set by an admin. A suspended account cannot sign in, and its requests are refused immediately. */
  suspendedAt: timestamp('suspended_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export type UserRow = typeof users.$inferSelect;
export type NewUserRow = typeof users.$inferInsert;
