import { z } from 'zod';

export const bookRideSchema = z.object({
  seats: z.number().int().min(1).max(8),
});

export const bookingIdParamsSchema = z.object({
  bookingId: z.uuid(),
});

export type BookRideInput = z.infer<typeof bookRideSchema>;
