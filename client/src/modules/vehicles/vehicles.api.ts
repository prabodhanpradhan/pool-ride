import { apiRequest } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

export type Vehicle = components['schemas']['Vehicle'];
export type VehicleInput = components['schemas']['VehicleInput'];
export type VehicleUpdate = components['schemas']['VehicleUpdate'];
export type VehicleCatalog = components['schemas']['VehicleCatalog'];
export type BodyType = components['schemas']['BodyType'];
export type FuelType = components['schemas']['FuelType'];

export const vehiclesApi = {
  catalog: () => apiRequest<VehicleCatalog>('/vehicle-catalog'),

  listMine: () => apiRequest<{ vehicles: Vehicle[] }>('/vehicles'),

  create: (body: VehicleInput) => apiRequest<Vehicle>('/vehicles', { method: 'POST', body: JSON.stringify(body) }),

  update: (vehicleId: string, body: VehicleUpdate) =>
    apiRequest<Vehicle>(`/vehicles/${vehicleId}`, { method: 'PATCH', body: JSON.stringify(body) }),

  remove: (vehicleId: string) => apiRequest<null>(`/vehicles/${vehicleId}`, { method: 'DELETE' }),
};
