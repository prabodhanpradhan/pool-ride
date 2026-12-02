import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { vehiclesApi, type VehicleInput, type VehicleUpdate } from './vehicles.api';

export const vehiclesKeys = {
  all: ['vehicles'] as const,
  catalog: () => [...vehiclesKeys.all, 'catalog'] as const,
  mine: () => [...vehiclesKeys.all, 'mine'] as const,
};

export function useVehicleCatalog() {
  return useQuery({
    queryKey: vehiclesKeys.catalog(),
    queryFn: vehiclesApi.catalog,
    staleTime: Infinity,
  });
}

export function useMyVehicles(enabled = true) {
  return useQuery({
    queryKey: vehiclesKeys.mine(),
    queryFn: async () => (await vehiclesApi.listMine()).vehicles,
    enabled,
  });
}

export function useCreateVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: VehicleInput) => vehiclesApi.create(body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehiclesKeys.mine() }),
  });
}

export function useUpdateVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ vehicleId, body }: { vehicleId: string; body: VehicleUpdate }) =>
      vehiclesApi.update(vehicleId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehiclesKeys.mine() }),
  });
}

export function useDeleteVehicle() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (vehicleId: string) => vehiclesApi.remove(vehicleId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: vehiclesKeys.mine() }),
  });
}
