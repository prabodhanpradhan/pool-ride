import { apiRequest } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';
import type { Booking, Ride } from '../rides/rides.api';

export type AdminUser = components['schemas']['AdminUser'];
export type AuditLogItem = components['schemas']['AuditLogItem'];
export type AdminCatalogMake = components['schemas']['AdminCatalogMake'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID.test(value.trim());
}

export const adminApi = {
  listUsers: (q: string) => {
    const query = new URLSearchParams({ limit: '50' });
    if (q.trim()) query.set('q', q.trim());
    return apiRequest<{ results: AdminUser[] }>(`/admin/users?${query}`);
  },

  suspendUser: (userId: string, reason: string) =>
    apiRequest<AdminUser>(`/admin/users/${userId}/suspend`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  unsuspendUser: (userId: string) => apiRequest<AdminUser>(`/admin/users/${userId}/unsuspend`, { method: 'POST' }),

  cancelRide: (rideId: string, reason: string) =>
    apiRequest<Ride>(`/admin/rides/${rideId}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),

  cancelBooking: (bookingId: string, reason: string) =>
    apiRequest<Booking>(`/admin/bookings/${bookingId}/cancel`, { method: 'POST', body: JSON.stringify({ reason }) }),

  listMakes: () => apiRequest<{ results: AdminCatalogMake[] }>('/admin/vehicle-makes'),

  createMake: (body: { name: string; allowsAnyModel: boolean }) =>
    apiRequest<AdminCatalogMake>('/admin/vehicle-makes', { method: 'POST', body: JSON.stringify(body) }),

  createModel: (makeId: string, name: string) =>
    apiRequest<{ id: string; name: string }>(`/admin/vehicle-makes/${makeId}/models`, {
      method: 'POST',
      body: JSON.stringify({ name }),
    }),

  auditLog: () => apiRequest<{ results: AuditLogItem[] }>('/admin/audit-log?limit=100'),
};
