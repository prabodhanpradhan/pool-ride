export type Coordinates = { latitude: number; longitude: number };

const EARTH_RADIUS_KM = 6371;
// Roads are longer than the straight line between two points, and average speed includes city traffic.
const ROAD_FACTOR = 1.25;
const AVERAGE_SPEED_KMH = 50;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/** Straight-line distance in kilometres. */
export function distanceKm(a: Coordinates, b: Coordinates): number {
  const dLat = toRadians(b.latitude - a.latitude);
  const dLon = toRadians(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(toRadians(a.latitude)) * Math.cos(toRadians(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(h));
}

/** Approximate driving distance in kilometres. */
export function roadDistanceKm(a: Coordinates, b: Coordinates): number {
  return distanceKm(a, b) * ROAD_FACTOR;
}

/** Approximate driving time in minutes. */
export function estimateDurationMinutes(a: Coordinates, b: Coordinates): number {
  return (roadDistanceKm(a, b) / AVERAGE_SPEED_KMH) * 60;
}

/** Departure plus the estimated driving time, rounded to 5 minutes so it matches the displayed duration. */
export function estimateArrival(departureAt: string, a: Coordinates, b: Coordinates): Date {
  const minutes = Math.max(5, Math.round(estimateDurationMinutes(a, b) / 5) * 5);
  return new Date(new Date(departureAt).getTime() + minutes * 60_000);
}

function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** A fair price range per seat, based on sharing fuel and toll costs for the distance. */
export function recommendedPriceRange(a: Coordinates, b: Coordinates): { min: number; max: number; suggested: number } {
  const km = roadDistanceKm(a, b);
  const min = Math.max(20, roundTo(km * 1.2, 10));
  const max = Math.max(min + 20, roundTo(km * 2, 10));
  const suggested = Math.min(10_000, Math.max(min, roundTo(km * 1.6, 10)));
  return { min, max: Math.min(10_000, max), suggested };
}
