import { apiRequest, type AuthResponse } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

export type RegisterRequest = components['schemas']['RegisterRequest'];
export type LoginRequest = components['schemas']['LoginRequest'];

export const authApi = {
  register: (body: RegisterRequest) =>
    apiRequest<AuthResponse>('/auth/register', { method: 'POST', body: JSON.stringify(body) }),

  login: (body: LoginRequest) => apiRequest<AuthResponse>('/auth/login', { method: 'POST', body: JSON.stringify(body) }),

  logout: (refreshToken: string) =>
    apiRequest<null>('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) }),

  forgotPassword: (email: string) =>
    apiRequest<null>('/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),

  resetPassword: (token: string, newPassword: string) =>
    apiRequest<null>('/auth/reset-password', { method: 'POST', body: JSON.stringify({ token, newPassword }) }),

  changePassword: (currentPassword: string, newPassword: string) =>
    apiRequest<AuthResponse>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};
