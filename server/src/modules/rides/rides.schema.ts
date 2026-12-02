import { z } from 'zod';

// Search parameters arrive as query strings, so they must be coerced from text
const latitude = z.coerce.number().min(-90).max(90);
const longitude = z.coerce.number().min(-180).max(180);

const ridePoint = z.object({
  placeId: z.string().min(1).max(100),
  name: z.string().trim().min(1).max(120),
  displayName: z.string().trim().min(1).max(255),
  latitude,
  longitude,
});

export const createRideSchema = z
  .object({
    vehicleId: z.uuid(),
    origin: ridePoint,
    destination: ridePoint,
    departureAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    pricePerSeat: z.number().int().min(0).max(10000),
    seatsOffered: z.number().int().min(1).max(8),
    notes: z.string().trim().max(500).optional(),
  })
  .refine((value) => value.origin.placeId !== value.destination.placeId, {
    message: 'Pickup and drop-off must be different places',
    path: ['destination'],
  });

export const searchRidesQuerySchema = z.object({
  originLat: latitude,
  originLon: longitude,
  destinationLat: latitude,
  destinationLon: longitude,
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD')
    .optional(),
  seats: z.coerce.number().int().min(1).max(8).default(1),
  radiusKm: z.coerce.number().min(1).max(50).default(15),
});

export const rideIdParamsSchema = z.object({
  rideId: z.uuid(),
});

export type CreateRideInput = z.infer<typeof createRideSchema>;
export type SearchRidesQuery = z.infer<typeof searchRidesQuerySchema>;
