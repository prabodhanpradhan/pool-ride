import { createHash, randomBytes } from 'node:crypto';

/** A URL-safe random token, for refresh tokens and password reset links. */
export function randomToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url');
}

/** SHA-256 hex digest. Tokens are stored hashed, so a leaked database cannot be used to sign in. */
export function sha256(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
