import { z } from 'zod';

/**
 * Normalizes an Indian mobile number to +91XXXXXXXXXX.
 * Accepts 10 digits, +91 followed by 10 digits, or either with spaces and hyphens.
 * Returns null when the number is not a valid Indian mobile number.
 */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/[\s\-()]/g, '');
  const match = /^(?:\+?91)?([6-9]\d{9})$/.exec(digits);
  return match ? `+91${match[1]}` : null;
}

/** Zod schema that validates and normalizes a phone number. */
export const indianPhoneSchema = z.string().transform((value, ctx) => {
  const normalized = normalizeIndianPhone(value);
  if (!normalized) {
    ctx.addIssue({ code: 'custom', message: 'Enter a valid 10-digit Indian mobile number' });
    return z.NEVER;
  }
  return normalized;
});
