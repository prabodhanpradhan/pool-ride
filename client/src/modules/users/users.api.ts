import { apiRequest } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

export type User = components['schemas']['User'];
export type PublicUser = components['schemas']['PublicUser'];
export type UpdateProfileRequest = components['schemas']['UpdateProfileRequest'];

export const usersApi = {
  getMe: () => apiRequest<User>('/users/me'),

  updateMe: (body: UpdateProfileRequest) =>
    apiRequest<User>('/users/me', { method: 'PATCH', body: JSON.stringify(body) }),

  getPublicProfile: (userId: string) => apiRequest<PublicUser>(`/users/${encodeURIComponent(userId)}`),
};
