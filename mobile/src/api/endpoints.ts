import { apiRequest, type AuthResponse } from './client';
import type { components } from './schema';

export type User = components['schemas']['User'];
export type PublicUser = components['schemas']['PublicUser'];
export type Vehicle = components['schemas']['Vehicle'];
export type VehicleInput = components['schemas']['VehicleInput'];
export type VehicleUpdate = components['schemas']['VehicleUpdate'];
export type VehicleCatalog = components['schemas']['VehicleCatalog'];
export type BodyType = Vehicle['bodyType'];
export type FuelType = Vehicle['fuelType'];
export type Place = components['schemas']['Place'];
export type RidePoint = components['schemas']['RidePoint'];
export type Ride = components['schemas']['Ride'];
export type Booking = components['schemas']['Booking'];
export type RidePassenger = components['schemas']['RidePassenger'];
export type CreateRideRequest = components['schemas']['CreateRideRequest'];

export type RideSearchParams = {
  originLat: number;
  originLon: number;
  destinationLat: number;
  destinationLon: number;
  date?: string;
  seats?: number;
  radiusKm?: number;
};

export const authApi = {
  register: (body: { fullName: string; email: string; password: string; phone?: string }) =>
    apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: { email: string; password: string }) =>
    apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  logout: (refreshToken: string) =>
    apiRequest<null>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),

  forgotPassword: (email: string) =>
    apiRequest<null>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<AuthResponse>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

export const usersApi = {
  getMe: () => apiRequest<User>('/users/me'),

  updateMe: (body: components['schemas']['UpdateProfileRequest']) =>
    apiRequest<User>('/users/me', { method: 'PATCH', body: JSON.stringify(body) }),

  getPublicProfile: (userId: string) => apiRequest<PublicUser>(`/users/${encodeURIComponent(userId)}`),
};

export const vehiclesApi = {
  catalog: () => apiRequest<VehicleCatalog>('/vehicle-catalog'),

  listMine: () => apiRequest<{ vehicles: Vehicle[] }>('/vehicles'),

  create: (body: VehicleInput) => apiRequest<Vehicle>('/vehicles', { method: 'POST', body: JSON.stringify(body) }),

  update: (vehicleId: string, body: VehicleUpdate) =>
    apiRequest<Vehicle>(`/vehicles/${vehicleId}`, { method: 'PATCH', body: JSON.stringify(body) }),

  remove: (vehicleId: string) => apiRequest<null>(`/vehicles/${vehicleId}`, { method: 'DELETE' }),
};

export const placesApi = {
  search: (q: string, signal?: AbortSignal) =>
    apiRequest<{ results: Place[] }>(`/places/autocomplete?${new URLSearchParams({ q })}`, { signal }),

  reverse: (latitude: number, longitude: number) =>
    apiRequest<Place>(`/places/reverse?${new URLSearchParams({ lat: String(latitude), lon: String(longitude) })}`),
};

export const ridesApi = {
  search: (params: RideSearchParams) => {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) query.set(key, String(value));
    }
    return apiRequest<{ results: Ride[] }>(`/rides?${query}`);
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
