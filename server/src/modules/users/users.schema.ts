import { z } from 'zod';
import { indianPhoneSchema } from '../../lib/phone.js';

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    phone: indianPhoneSchema.nullable().optional(),
    bio: z.string().trim().max(500).nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update',
  });

export const userIdParamsSchema = z.object({
  userId: z.uuid(),
});
