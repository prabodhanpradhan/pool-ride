import type { RideDetailRow } from './rides.repository.js';

export type RidePoint = {
  placeId: string;
  name: string;
  displayName: string;
  latitude: number;
  longitude: number;
};

export type Ride = {
  id: string;
  driver: { id: string; fullName: string };
  vehicle: { id: string; make: string; model: string; color: string; hasAc: boolean };
  origin: RidePoint;
  destination: RidePoint;
  departureAt: string;
  pricePerSeat: number;
  seatsOffered: number;
  seatsAvailable: number;
  status: 'open' | 'cancelled';
  notes: string | null;
  /** Only set for the driver and for passengers with a confirmed booking */
  driverPhone: string | null;
  createdAt: string;
};

/**
 * Builds the Ride response. The driver's phone number is included only when `viewerCanSeePhone` is true,
 * which the caller decides (the driver, or a passenger with a confirmed booking).
 */
export function toRide(row: RideDetailRow, viewerCanSeePhone: boolean): Ride {
  const { ride, driver, vehicle } = row;
  return {
    id: ride.id,
    driver: { id: driver.id, fullName: driver.fullName },
    vehicle: {
      id: vehicle.id,
      make: vehicle.make,
      model: vehicle.model,
      color: vehicle.color,
      hasAc: vehicle.hasAc,
    },
    origin: {
      placeId: ride.originPlaceId,
      name: ride.originName,
      displayName: ride.originDisplayName,
      latitude: ride.originLatitude,
      longitude: ride.originLongitude,
    },
    destination: {
      placeId: ride.destinationPlaceId,
      name: ride.destinationName,
      displayName: ride.destinationDisplayName,
      latitude: ride.destinationLatitude,
      longitude: ride.destinationLongitude,
    },
    departureAt: ride.departureAt.toISOString(),
    pricePerSeat: ride.pricePerSeat,
    seatsOffered: ride.seatsOffered,
    seatsAvailable: ride.seatsAvailable,
    status: ride.status,
    notes: ride.notes,
    driverPhone: viewerCanSeePhone ? driver.phone : null,
    createdAt: ride.createdAt.toISOString(),
  };
}
