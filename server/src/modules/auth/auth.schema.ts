import { z } from 'zod';
import { indianPhoneSchema } from '../../lib/phone.js';

const email = z.string().trim().toLowerCase().max(254).email();

/** At least 8 characters with a letter and a number. */
const newPassword = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128)
  .refine((value) => /[A-Za-z]/.test(value), 'Password must contain a letter')
  .refine((value) => /\d/.test(value), 'Password must contain a number');

export const registerSchema = z.object({
  email,
  password: newPassword,
  fullName: z.string().trim().min(2).max(100),
  phone: indianPhoneSchema.optional(),
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(20).max(200),
});

export const forgotPasswordSchema = z.object({
  email,
});

export const resetPasswordSchema = z.object({
  token: z.string().min(20).max(200),
  newPassword,
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1).max(128),
    newPassword,
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: 'New password must be different from the current password',
    path: ['newPassword'],
  });

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
