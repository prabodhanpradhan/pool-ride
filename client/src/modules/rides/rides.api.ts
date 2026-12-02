import { apiRequest } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

export type Ride = components['schemas']['Ride'];
export type RidePoint = components['schemas']['RidePoint'];
export type CreateRideRequest = components['schemas']['CreateRideRequest'];
export type RidePassenger = components['schemas']['RidePassenger'];
export type Booking = components['schemas']['Booking'];

export type RideSearchParams = {
  originLat: number;
  originLon: number;
  destinationLat: number;
  destinationLon: number;
  date?: string;
  seats?: number;
  radiusKm?: number;
};

export const ridesApi = {
  search: (params: RideSearchParams, signal?: AbortSignal) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) query.set(key, String(value));
    }
    return apiRequest<{ results: Ride[] }>(`/rides?${query}`, { signal });
  },

  create: (body: CreateRideRequest) => apiRequest<Ride>('/rides', { method: 'POST', body: JSON.stringify(body) }),

  listMine: () => apiRequest<{ results: Ride[] }>('/rides/mine'),

  get: (rideId: string) => apiRequest<Ride>(`/rides/${encodeURIComponent(rideId)}`),

  cancel: (rideId: string) => apiRequest<Ride>(`/rides/${rideId}/cancel`, { method: 'POST' }),

  listPassengers: (rideId: string) => apiRequest<{ results: RidePassenger[] }>(`/rides/${rideId}/bookings`),

  book: (rideId: string, seats: number) =>
    apiRequest<Booking>(`/rides/${rideId}/bookings`, { method: 'POST', body: JSON.stringify({ seats }) }),
};

export const bookingsApi = {
  listMine: () => apiRequest<{ results: Booking[] }>('/bookings/mine'),

  cancel: (bookingId: string) => apiRequest<Booking>(`/bookings/${bookingId}/cancel`, { method: 'POST' }),
};
