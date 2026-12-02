import { useQuery } from '@tanstack/react-query';
import { healthApi } from './health.api';

export const healthKeys = {
  all: ['health'] as const,
  status: () => [...healthKeys.all, 'status'] as const,
};

export function useHealthStatus() {
  return useQuery({
    queryKey: healthKeys.status(),
    queryFn: healthApi.getHealth,
    refetchInterval: 30_000,
  });
}
