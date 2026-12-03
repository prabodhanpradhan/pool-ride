import type { Place, RidePoint } from '../api/endpoints';
import { todayIst } from './format';

/** A place chosen in a search or publish form. */
export type SearchPoint = {
  id: string;
  name: string;
  displayName: string;
  latitude: number;
  longitude: number;
};

export type SearchCriteria = {
  from: SearchPoint;
  to: SearchPoint;
  /** IST calendar date, YYYY-MM-DD */
  date: string;
  seats: number;
};

export const MAX_SEATS = 8;

export function placeToPoint(place: Place): SearchPoint {
  return {
    id: place.id,
    name: place.name,
    displayName: place.displayName,
    latitude: place.latitude,
    longitude: place.longitude,
  };
}

export function pointToRidePoint(point: SearchPoint): RidePoint {
  return {
    placeId: point.id,
    name: point.name,
    displayName: point.displayName,
    latitude: point.latitude,
    longitude: point.longitude,
  };
}

export function ridePointToPoint(point: RidePoint): SearchPoint {
  return {
    id: point.placeId,
    name: point.name,
    displayName: point.displayName,
    latitude: point.latitude,
    longitude: point.longitude,
  };
}

/** Clamps seat counts to what the platform allows. */
export function clampSeats(value: number): number {
  return Math.min(MAX_SEATS, Math.max(1, Math.trunc(value) || 1));
}

export function defaultDate(): string {
  return todayIst();
}
