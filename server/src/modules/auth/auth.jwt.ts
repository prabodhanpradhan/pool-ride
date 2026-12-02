import { SignJWT, jwtVerify } from 'jose';

const ISSUER = 'poolride-api';
const AUDIENCE = 'poolride-web';

export type AccessTokenService = {
  issue(userId: string): Promise<{ token: string; expiresIn: number }>;
  /** Returns the user ID for a valid, unexpired token, or null. Never throws. */
  verify(token: string): Promise<string | null>;
};

/** Short-lived signed access tokens (HS256). Refresh tokens are separate, opaque and stored hashed. */
export function createAccessTokenService({
  secret,
  ttlMinutes,
}: {
  secret: string;
  ttlMinutes: number;
}): AccessTokenService {
  const key = new TextEncoder().encode(secret);

  return {
    async issue(userId) {
      const token = await new SignJWT({})
        .setProtectedHeader({ alg: 'HS256' })
        .setSubject(userId)
        .setIssuer(ISSUER)
        .setAudience(AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(`${ttlMinutes}m`)
        .sign(key);
      return { token, expiresIn: ttlMinutes * 60 };
    },

    async verify(token) {
      try {
        const { payload } = await jwtVerify(token, key, {
          issuer: ISSUER,
          audience: AUDIENCE,
          algorithms: ['HS256'],
        });
        return typeof payload.sub === 'string' ? payload.sub : null;
      } catch {
        return null;
      }
    },
  };
}
