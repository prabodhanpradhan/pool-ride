import type { Db } from '../../db/index.js';
import { isUniqueViolation } from '../../lib/db-errors.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { revokeAllRefreshTokensForUser } from '../auth/auth.repository.js';
import { toBooking, type Booking } from '../bookings/bookings.service.js';
import {
  cancelConfirmedBookingsForRide,
  findBookingById,
  lockBooking,
  setBookingCancelled,
} from '../bookings/bookings.repository.js';
import { toRide, type Ride } from '../rides/rides.mapper.js';
import { adjustSeatsAvailable, findRideDetail, lockRide, setRideCancelled } from '../rides/rides.repository.js';
import { findUserById, updateUser } from '../users/users.repository.js';
import type { UserRow } from '../users/users.table.js';
import { findMakeById, insertMake, insertModel, loadCatalog } from '../vehicles/vehicles.catalog.repository.js';
import { insertAdminAction, listAuditEntries, listCatalogMakes, searchUsers, type AuditEntry } from './admin.repository.js';
import type { CreateMakeInput, CreateModelInput } from './admin.schema.js';

/** A user as an admin sees it: includes the role and suspension state. */
export type AdminUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  bio: string | null;
  role: 'user' | 'admin';
  suspendedAt: string | null;
  createdAt: string;
};

export type CatalogMake = { id: string; name: string; allowsAnyModel: boolean };
export type CatalogModel = { id: string; name: string };

export type AuditLogItem = {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  reason: string | null;
  adminEmail: string;
  createdAt: string;
};

function toAdminUser(row: UserRow): AdminUser {
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName,
    phone: row.phone,
    bio: row.bio,
    role: row.role,
    suspendedAt: row.suspendedAt ? row.suspendedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
  };
}

const DUPLICATE_MAKE = 'A make with this name already exists';
const DUPLICATE_MODEL = 'This model is already in the catalog for this make';

/**
 * Platform moderation. Every method that changes data writes an audit row in the same transaction,
 * so an action and its record can never disagree.
 */
export class AdminService {
  constructor(private readonly db: Db) {}

  async listMakes() {
    return listCatalogMakes(this.db);
  }

  async listUsers(q: string | undefined, limit: number): Promise<AdminUser[]> {
    const rows = await searchUsers(this.db, { q, limit });
    return rows.map(toAdminUser);
  }

  async getUser(userId: string): Promise<AdminUser> {
    return toAdminUser(await this.requireUser(userId));
  }

  async suspendUser(adminId: string, userId: string, input: { reason: string }): Promise<AdminUser> {
    if (adminId === userId) throw new ForbiddenError('You cannot suspend your own account');

    const target = await this.requireUser(userId);
    if (target.role === 'admin') throw new ForbiddenError('Admin accounts cannot be suspended');
    if (target.suspendedAt) throw new ConflictError('This account is already suspended');

    await this.db.transaction(async (tx) => {
      await updateUser(tx, userId, { suspendedAt: new Date() });
      // Signs the account out everywhere. Access tokens are refused at once by the auth plugin.
      await revokeAllRefreshTokensForUser(tx, userId);
      await insertAdminAction(tx, {
        adminId,
        action: 'user.suspend',
        targetType: 'user',
        targetId: userId,
        reason: input.reason,
      });
    });

    return this.getUser(userId);
  }

  async unsuspendUser(adminId: string, userId: string): Promise<AdminUser> {
    const target = await this.requireUser(userId);
    if (!target.suspendedAt) throw new ConflictError('This account is not suspended');

    await this.db.transaction(async (tx) => {
      await updateUser(tx, userId, { suspendedAt: null });
      await insertAdminAction(tx, {
        adminId,
        action: 'user.unsuspend',
        targetType: 'user',
        targetId: userId,
        reason: null,
      });
    });

    return this.getUser(userId);
  }

  async cancelRide(adminId: string, rideId: string, input: { reason: string }): Promise<Ride> {
    await this.db.transaction(async (tx) => {
      const ride = await lockRide(tx, rideId);
      if (!ride) throw new NotFoundError('Ride not found');
      if (ride.status === 'cancelled') throw new ConflictError('This ride is already cancelled');

      await setRideCancelled(tx, rideId);
      await cancelConfirmedBookingsForRide(tx, rideId);
      await insertAdminAction(tx, { adminId, action: 'ride.cancel', targetType: 'ride', targetId: rideId, reason: input.reason });
    });

    const detail = await findRideDetail(this.db, rideId);
    if (!detail) throw new NotFoundError('Ride not found');
    return toRide(detail, true);
  }

  async cancelBooking(adminId: string, bookingId: string, input: { reason: string }): Promise<Booking> {
    const existing = await findBookingById(this.db, bookingId);
    if (!existing) throw new NotFoundError('Booking not found');

    await this.db.transaction(async (tx) => {
      // Same lock order as passengers and drivers: ride first, then booking
      const ride = await lockRide(tx, existing.rideId);
      if (!ride) throw new NotFoundError('Ride not found');
      const booking = await lockBooking(tx, bookingId);
      if (!booking) throw new NotFoundError('Booking not found');
      if (booking.status === 'cancelled') throw new ConflictError('This booking is already cancelled');
      if (ride.departureAt <= new Date()) throw new ConflictError('This ride has already left');

      await setBookingCancelled(tx, bookingId);
      await adjustSeatsAvailable(tx, booking.rideId, booking.seats);
      await insertAdminAction(tx, {
        adminId,
        action: 'booking.cancel',
        targetType: 'booking',
        targetId: bookingId,
        reason: input.reason,
      });
    });

    const updated = await findBookingById(this.db, bookingId);
    if (!updated) throw new NotFoundError('Booking not found');
    const detail = await findRideDetail(this.db, updated.rideId);
    if (!detail) throw new NotFoundError('Ride not found');
    return toBooking(updated, detail);
  }

  async addMake(adminId: string, input: CreateMakeInput): Promise<CatalogMake> {
    try {
      return await this.db.transaction(async (tx) => {
        const catalog = await loadCatalog(tx);
        if (catalog.some((make) => make.name.toLowerCase() === input.name.toLowerCase())) {
          throw new ConflictError(DUPLICATE_MAKE);
        }
        const row = await insertMake(tx, { name: input.name, allowsAnyModel: input.allowsAnyModel });
        await insertAdminAction(tx, {
          adminId,
          action: 'vehicle_make.create',
          targetType: 'vehicle_make',
          targetId: row.id,
          reason: null,
        });
        return { id: row.id, name: row.name, allowsAnyModel: row.allowsAnyModel };
      });
    } catch (error) {
      // Two admins adding the same make at the same moment: the unique index decides the winner
      if (isUniqueViolation(error)) throw new ConflictError(DUPLICATE_MAKE);
      throw error;
    }
  }

  async addModel(adminId: string, makeId: string, input: CreateModelInput): Promise<CatalogModel> {
    const make = await findMakeById(this.db, makeId);
    if (!make) throw new NotFoundError('Make not found');
    if (make.allowsAnyModel) {
      throw new ValidationError(`${make.name} accepts any model name, so models cannot be added to it`);
    }

    try {
      return await this.db.transaction(async (tx) => {
        const entry = (await loadCatalog(tx)).find((item) => item.name === make.name);
        if (entry?.models.some((model) => model.toLowerCase() === input.name.toLowerCase())) {
          throw new ConflictError(DUPLICATE_MODEL);
        }
        const row = await insertModel(tx, makeId, input.name);
        await insertAdminAction(tx, {
          adminId,
          action: 'vehicle_model.create',
          targetType: 'vehicle_model',
          targetId: row.id,
          reason: null,
        });
        return row;
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError(DUPLICATE_MODEL);
      throw error;
    }
  }

  async auditLog(limit: number): Promise<AuditLogItem[]> {
    const entries: AuditEntry[] = await listAuditEntries(this.db, limit);
    return entries.map((entry) => ({ ...entry, createdAt: entry.createdAt.toISOString() }));
  }

  private async requireUser(userId: string): Promise<UserRow> {
    const row = await findUserById(this.db, userId);
    if (!row) throw new NotFoundError('User not found');
    return row;
  }
}
