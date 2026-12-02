import { z } from 'zod';

export const listUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const auditLogQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(50),
});

export const userIdParamsSchema = z.object({ userId: z.uuid() });
export const rideIdParamsSchema = z.object({ rideId: z.uuid() });
export const bookingIdParamsSchema = z.object({ bookingId: z.uuid() });
export const makeIdParamsSchema = z.object({ makeId: z.uuid() });

/** Every destructive admin action needs a reason, which is kept in the audit log. */
export const reasonSchema = z.object({
  reason: z.string().trim().min(3, 'Give a reason of at least 3 characters').max(500),
});

export const createMakeSchema = z.object({
  name: z.string().trim().min(2).max(60),
  allowsAnyModel: z.boolean().default(false),
});

export const createModelSchema = z.object({
  name: z.string().trim().min(1).max(60),
});

export type ReasonInput = z.infer<typeof reasonSchema>;
export type CreateMakeInput = z.infer<typeof createMakeSchema>;
export type CreateModelInput = z.infer<typeof createModelSchema>;
