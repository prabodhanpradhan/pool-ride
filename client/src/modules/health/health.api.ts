import { apiRequest } from '../../lib/api/client';
import type { components } from '../../lib/api/schema';

export type HealthStatus = components['schemas']['HealthStatus'];

export const healthApi = {
  getHealth: () => apiRequest<HealthStatus>('/health'),
};
