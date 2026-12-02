import { isValidIsoDay, todayIst } from '../../lib/format';
import type { Place } from '../places/places.api';
import type { RidePoint } from './rides.api';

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

function writePoint(params: URLSearchParams, prefix: string, point: SearchPoint) {
  params.set(`${prefix}`, point.name);
  params.set(`${prefix}_label`, point.displayName);
  params.set(`${prefix}_id`, point.id);
  params.set(`${prefix}_lat`, point.latitude.toFixed(6));
  params.set(`${prefix}_lon`, point.longitude.toFixed(6));
}

function readPoint(params: URLSearchParams, prefix: string): SearchPoint | null {
  const name = params.get(prefix);
  const latitude = Number(params.get(`${prefix}_lat`));
  const longitude = Number(params.get(`${prefix}_lon`));
  if (!name || !Number.isFinite(latitude) || !Number.isFinite(longitude) || !params.has(`${prefix}_lat`)) return null;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return {
    id: params.get(`${prefix}_id`) ?? `${latitude},${longitude}`,
    name,
    displayName: params.get(`${prefix}_label`) ?? name,
    latitude,
    longitude,
  };
}

export function searchUrl(criteria: SearchCriteria): string {
  const params = new URLSearchParams();
  writePoint(params, 'from', criteria.from);
  writePoint(params, 'to', criteria.to);
  params.set('date', criteria.date);
  params.set('seats', String(criteria.seats));
  return `/search?${params}`;
}

/** Reads search criteria from the URL. Returns null if the pickup or drop-off is missing. */
export function readCriteria(params: URLSearchParams): SearchCriteria | null {
  const from = readPoint(params, 'from');
  const to = readPoint(params, 'to');
  if (!from || !to) return null;

  const today = todayIst();
  const rawDate = params.get('date');
  const date = isValidIsoDay(rawDate) && rawDate >= today ? rawDate : today;
  const seats = Math.min(MAX_SEATS, Math.max(1, Math.trunc(Number(params.get('seats'))) || 1));
  return { from, to, date, seats };
}

/** Partial criteria for pre-filling the search bar (for example when only the date is in the URL). */
export function readPartialCriteria(params: URLSearchParams): Partial<SearchCriteria> {
  const full = readCriteria(params);
  if (full) return full;
  return { from: readPoint(params, 'from') ?? undefined, to: readPoint(params, 'to') ?? undefined };
}
