import type { Db } from '../../db/index.js';
import { isUniqueViolation } from '../../lib/db-errors.js';
import { ConflictError, ForbiddenError, NotFoundError } from '../../lib/errors.js';
import { findRideDetail, adjustSeatsAvailable, listRideDetailsByIds, lockRide, type RideDetailRow } from '../rides/rides.repository.js';
import { toRide, type Ride } from '../rides/rides.mapper.js';
import {
  findBookingById,
  findConfirmedBooking,
  insertBooking,
  listBookingsForPassenger,
  listConfirmedPassengers,
  lockBooking,
  setBookingCancelled,
} from './bookings.repository.js';
import type { BookingRow } from './bookings.table.js';

export type Booking = {
  id: string;
  rideId: string;
  seats: number;
  status: 'confirmed' | 'cancelled';
  createdAt: string;
  cancelledAt: string | null;
  ride: Ride;
};

export type RidePassenger = {
  bookingId: string;
  seats: number;
  passenger: { id: string; fullName: string; phone: string | null };
};

export function toBooking(row: BookingRow, detail: RideDetailRow): Booking {
  return {
    id: row.id,
    rideId: row.rideId,
    seats: row.seats,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    cancelledAt: row.cancelledAt ? row.cancelledAt.toISOString() : null,
    // The passenger sees the driver's phone only while the booking is confirmed
    ride: toRide(detail, row.status === 'confirmed'),
  };
}

export class BookingsService {
  constructor(private readonly db: Db) {}

  async book(passengerId: string, rideId: string, seats: number): Promise<Booking> {
    const booking = await this.db.transaction(async (tx) => {
      // Lock the ride first so two passengers cannot both take the last seat
      const ride = await lockRide(tx, rideId);
      if (!ride) throw new NotFoundError('Ride not found');
      if (ride.driverId === passengerId) throw new ForbiddenError('You cannot book your own ride');
      if (ride.status !== 'open' || ride.departureAt <= new Date()) {
        throw new ConflictError('This ride is no longer available for booking');
      }
      if (seats > ride.seatsAvailable) {
        throw new ConflictError(`Only ${ride.seatsAvailable} seat(s) left on this ride`);
      }
      if (await findConfirmedBooking(tx, rideId, passengerId)) {
        throw new ConflictError('You have already booked this ride');
      }

      let row: BookingRow;
      try {
        row = await insertBooking(tx, { rideId, passengerId, seats });
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError('You have already booked this ride');
        throw error;
      }

      await adjustSeatsAvailable(tx, rideId, -seats);
      return row;
    });

    return toBooking(booking, await this.requireRideDetail(rideId));
  }

  async cancel(passengerId: string, bookingId: string): Promise<Booking> {
    const existing = await findBookingById(this.db, bookingId);
    if (!existing) throw new NotFoundError('Booking not found');

    await this.db.transaction(async (tx) => {
      // Lock order matches cancelling a ride (ride, then booking), which prevents deadlocks
      const ride = await lockRide(tx, existing.rideId);
      if (!ride) throw new NotFoundError('Ride not found');

      const booking = await lockBooking(tx, bookingId);
      if (!booking) throw new NotFoundError('Booking not found');
      if (booking.passengerId !== passengerId) {
        throw new ForbiddenError('This booking belongs to another passenger');
      }
      if (booking.status === 'cancelled') throw new ConflictError('This booking is already cancelled');
      if (ride.departureAt <= new Date()) throw new ConflictError('This ride has already left');

      await setBookingCancelled(tx, bookingId);
      await adjustSeatsAvailable(tx, booking.rideId, booking.seats);
    });

    const updated = await findBookingById(this.db, bookingId);
    if (!updated) throw new NotFoundError('Booking not found');
    return toBooking(updated, await this.requireRideDetail(updated.rideId));
  }

  async listMine(passengerId: string): Promise<Booking[]> {
    const bookingRows = await listBookingsForPassenger(this.db, passengerId);
    const details = await listRideDetailsByIds(
      this.db,
      bookingRows.map((row) => row.rideId),
    );
    const detailByRideId = new Map(details.map((detail) => [detail.ride.id, detail]));

    return bookingRows
      .flatMap((row) => {
        const detail = detailByRideId.get(row.rideId);
        return detail ? [toBooking(row, detail)] : [];
      })
      .sort((a, b) => a.ride.departureAt.localeCompare(b.ride.departureAt));
  }

  async listPassengers(driverId: string, rideId: string): Promise<RidePassenger[]> {
    const detail = await this.requireRideDetail(rideId);
    if (detail.ride.driverId !== driverId) {
      throw new ForbiddenError('Only the driver can see the passenger list');
    }
    return listConfirmedPassengers(this.db, rideId);
  }

  private async requireRideDetail(rideId: string): Promise<RideDetailRow> {
    const detail = await findRideDetail(this.db, rideId);
    if (!detail) throw new NotFoundError('Ride not found');
    return detail;
  }
}
