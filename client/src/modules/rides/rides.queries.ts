import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { bookingsApi, ridesApi, type CreateRideRequest, type RideSearchParams } from './rides.api';

export const ridesKeys = {
  all: ['rides'] as const,
  search: (params: RideSearchParams) => [...ridesKeys.all, 'search', params] as const,
  detail: (rideId: string) => [...ridesKeys.all, 'detail', rideId] as const,
  mine: () => [...ridesKeys.all, 'mine'] as const,
  passengers: (rideId: string) => [...ridesKeys.all, 'passengers', rideId] as const,
};

export const bookingsKeys = {
  all: ['bookings'] as const,
  mine: () => [...bookingsKeys.all, 'mine'] as const,
};

export function useRideSearch(params: RideSearchParams | null) {
  return useQuery({
    queryKey: ridesKeys.search(params ?? ({} as RideSearchParams)),
    queryFn: async ({ signal }) => (await ridesApi.search(params!, signal)).results,
    enabled: params !== null,
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

export function useRide(rideId: string) {
  return useQuery({
    queryKey: ridesKeys.detail(rideId),
    queryFn: () => ridesApi.get(rideId),
  });
}

export function useMyRides(enabled = true) {
  return useQuery({
    queryKey: ridesKeys.mine(),
    queryFn: async () => (await ridesApi.listMine()).results,
    enabled,
  });
}

export function useRidePassengers(rideId: string, enabled: boolean) {
  return useQuery({
    queryKey: ridesKeys.passengers(rideId),
    queryFn: async () => (await ridesApi.listPassengers(rideId)).results,
    enabled,
  });
}

export function useMyBookings(enabled = true) {
  return useQuery({
    queryKey: bookingsKeys.mine(),
    queryFn: async () => (await bookingsApi.listMine()).results,
    enabled,
  });
}

export function useCreateRide() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateRideRequest) => ridesApi.create(body),
    onSuccess: (ride) => {
      queryClient.setQueryData(ridesKeys.detail(ride.id), ride);
      queryClient.invalidateQueries({ queryKey: ridesKeys.all });
    },
  });
}

export function useCancelRide() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (rideId: string) => ridesApi.cancel(rideId),
    onSuccess: (ride) => {
      queryClient.setQueryData(ridesKeys.detail(ride.id), ride);
      queryClient.invalidateQueries({ queryKey: ridesKeys.all });
    },
  });
}

export function useBookRide() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ rideId, seats }: { rideId: string; seats: number }) => ridesApi.book(rideId, seats),
    onSuccess: (booking) => {
      queryClient.setQueryData(ridesKeys.detail(booking.rideId), booking.ride);
      queryClient.invalidateQueries({ queryKey: ridesKeys.all });
      queryClient.invalidateQueries({ queryKey: bookingsKeys.all });
    },
  });
}

export function useCancelBooking() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (bookingId: string) => bookingsApi.cancel(bookingId),
    onSuccess: (booking) => {
      queryClient.invalidateQueries({ queryKey: ridesKeys.all });
      queryClient.invalidateQueries({ queryKey: bookingsKeys.all });
      queryClient.setQueryData(ridesKeys.detail(booking.rideId), booking.ride);
    },
  });
}
