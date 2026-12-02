import { z } from 'zod';

const latitude = z.coerce.number().min(-90).max(90);
const longitude = z.coerce.number().min(-180).max(180);

export const searchPlacesQuerySchema = z
  .object({
    q: z.string().trim().min(2).max(100),
    lat: latitude.optional(),
    lon: longitude.optional(),
    limit: z.coerce.number().int().min(1).max(10).default(6),
  })
  .refine((value) => (value.lat === undefined) === (value.lon === undefined), {
    message: 'lat and lon must be provided together',
    path: ['lat'],
  });

export const reversePlaceQuerySchema = z.object({
  lat: latitude,
  lon: longitude,
});
