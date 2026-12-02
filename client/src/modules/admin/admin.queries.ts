import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ridesKeys } from '../rides/rides.queries';
import { vehiclesKeys } from '../vehicles/vehicles.queries';
import { adminApi } from './admin.api';

export const adminKeys = {
  all: ['admin'] as const,
  users: (q: string) => [...adminKeys.all, 'users', q] as const,
  makes: () => [...adminKeys.all, 'makes'] as const,
  audit: () => [...adminKeys.all, 'audit'] as const,
};

export function useAdminUsers(q: string) {
  return useQuery({
    queryKey: adminKeys.users(q),
    queryFn: async () => (await adminApi.listUsers(q)).results,
  });
}

export function useSuspendUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) => adminApi.suspendUser(userId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: adminKeys.audit() });
    },
  });
}

export function useUnsuspendUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => adminApi.unsuspendUser(userId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
      queryClient.invalidateQueries({ queryKey: adminKeys.audit() });
    },
  });
}

export function useAdminCancelRide() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ rideId, reason }: { rideId: string; reason: string }) => adminApi.cancelRide(rideId, reason),
    onSuccess: (ride) => {
      queryClient.setQueryData(ridesKeys.detail(ride.id), ride);
      queryClient.invalidateQueries({ queryKey: ridesKeys.all });
      queryClient.invalidateQueries({ queryKey: adminKeys.audit() });
    },
  });
}

export function useAdminCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ bookingId, reason }: { bookingId: string; reason: string }) =>
      adminApi.cancelBooking(bookingId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ridesKeys.all });
      queryClient.invalidateQueries({ queryKey: adminKeys.audit() });
    },
  });
}

export function useAdminMakes() {
  return useQuery({
    queryKey: adminKeys.makes(),
    queryFn: async () => (await adminApi.listMakes()).results,
  });
}

export function useCreateMake() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; allowsAnyModel: boolean }) => adminApi.createMake(body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.makes() });
      queryClient.invalidateQueries({ queryKey: adminKeys.audit() });
      queryClient.invalidateQueries({ queryKey: vehiclesKeys.catalog() });
    },
  });
}

export function useCreateModel() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ makeId, name }: { makeId: string; name: string }) => adminApi.createModel(makeId, name),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: adminKeys.makes() });
      queryClient.invalidateQueries({ queryKey: adminKeys.audit() });
      queryClient.invalidateQueries({ queryKey: vehiclesKeys.catalog() });
    },
  });
}

export function useAuditLog() {
  return useQuery({
    queryKey: adminKeys.audit(),
    queryFn: async () => (await adminApi.auditLog()).results,
  });
}
