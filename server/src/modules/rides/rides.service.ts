import type { Db } from '../../db/index.js';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../lib/errors.js';
import { cancelConfirmedBookingsForRide, findConfirmedBooking } from '../bookings/bookings.repository.js';
import { findVehicleForOwner } from '../vehicles/vehicles.repository.js';
import { toRide, type Ride } from './rides.mapper.js';
import type { CreateRideInput, SearchRidesQuery } from './rides.schema.js';
import {
  findRideDetail,
  insertRide,
  listRideDetailsByDriver,
  lockRide,
  searchOpenRides,
  setRideCancelled,
  type RideDetailRow,
} from './rides.repository.js';

const SEARCH_LIMIT = 50;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const IST_OFFSET = '+05:30';

export class RidesService {
  constructor(private readonly db: Db) {}

  async create(driverId: string, input: CreateRideInput): Promise<Ride> {
    const vehicle = await findVehicleForOwner(this.db, driverId, input.vehicleId);
    if (!vehicle) throw new NotFoundError('Vehicle not found');

    // The driver takes one seat, so passengers can use at most the rest
    const maxSeats = vehicle.seatCapacity - 1;
    if (input.seatsOffered > maxSeats) {
      throw new ValidationError(`This vehicle can offer at most ${maxSeats} seat(s) to passengers`, [
        { field: 'seatsOffered', message: `Maximum is ${maxSeats}` },
      ]);
    }
    if (input.departureAt <= new Date()) {
      throw new ValidationError('Departure time must be in the future', [
        { field: 'departureAt', message: 'Must be in the future' },
      ]);
    }

    const row = await insertRide(this.db, {
      driverId,
      vehicleId: vehicle.id,
      originPlaceId: input.origin.placeId,
      originName: input.origin.name,
      originDisplayName: input.origin.displayName,
      originLatitude: input.origin.latitude,
      originLongitude: input.origin.longitude,
      destinationPlaceId: input.destination.placeId,
      destinationName: input.destination.name,
      destinationDisplayName: input.destination.displayName,
      destinationLatitude: input.destination.latitude,
      destinationLongitude: input.destination.longitude,
      departureAt: input.departureAt,
      pricePerSeat: input.pricePerSeat,
      seatsOffered: input.seatsOffered,
      seatsAvailable: input.seatsOffered,
      notes: input.notes || null,
    });

    const detail = await findRideDetail(this.db, row.id);
    if (!detail) throw new NotFoundError('Ride not found');
    return toRide(detail, true);
  }

  async search(query: SearchRidesQuery): Promise<Ride[]> {
    const now = new Date();
    const rows = await searchOpenRides(this.db, {
      origin: { latitude: query.originLat, longitude: query.originLon },
      destination: { latitude: query.destinationLat, longitude: query.destinationLon },
      radiusMeters: query.radiusKm * 1000,
      seats: query.seats,
      now,
      departureWindow: query.date ? istDayWindow(query.date) : undefined,
      limit: SEARCH_LIMIT,
    });
    // Search results never include the phone number. That is only shown after booking.
    return rows.map((row) => toRide(row, false));
  }

  async listMine(driverId: string): Promise<Ride[]> {
    const rows = await listRideDetailsByDriver(this.db, driverId);
    return rows.map((row) => toRide(row, true));
  }

  /** `viewerId` is null for anonymous visitors. The phone number is only shown to the driver or a confirmed passenger. */
  async get(rideId: string, viewerId: string | null): Promise<Ride> {
    const detail = await this.requireDetail(rideId);
    const canSeePhone = await this.viewerCanSeePhone(detail, viewerId);
    return toRide(detail, canSeePhone);
  }

  async cancel(driverId: string, rideId: string): Promise<Ride> {
    await this.db.transaction(async (tx) => {
      const ride = await lockRide(tx, rideId);
      if (!ride) throw new NotFoundError('Ride not found');
      if (ride.driverId !== driverId) throw new ForbiddenError('Only the driver can cancel this ride');
      if (ride.status === 'cancelled') throw new ConflictError('This ride is already cancelled');

      await setRideCancelled(tx, rideId);
      await cancelConfirmedBookingsForRide(tx, rideId);
    });

    return this.get(rideId, driverId);
  }

  private async requireDetail(rideId: string): Promise<RideDetailRow> {
    const detail = await findRideDetail(this.db, rideId);
    if (!detail) throw new NotFoundError('Ride not found');
    return detail;
  }

  private async viewerCanSeePhone(detail: RideDetailRow, viewerId: string | null): Promise<boolean> {
    if (!viewerId) return false;
    if (detail.ride.driverId === viewerId) return true;
    const booking = await findConfirmedBooking(this.db, detail.ride.id, viewerId);
    return booking !== undefined;
  }
}

/**
 * The whole day of `date` (YYYY-MM-DD) in India Standard Time, as a [start, end) window.
 * Throws if the date does not exist, such as 2026-02-31.
 */
export function istDayWindow(date: string): { start: Date; end: Date } {
  const start = new Date(`${date}T00:00:00${IST_OFFSET}`);
  const isInvalid = Number.isNaN(start.getTime());
  // Converting back to IST catches dates that JavaScript would silently roll over, such as Feb 31
  const roundTrip = isInvalid ? '' : new Date(start.getTime() + 330 * 60_000).toISOString().slice(0, 10);
  if (isInvalid || roundTrip !== date) {
    throw new ValidationError('Enter a real date in the format YYYY-MM-DD', [{ field: 'date', message: 'Invalid date' }]);
  }
  return { start, end: new Date(start.getTime() + ONE_DAY_MS) };
}
