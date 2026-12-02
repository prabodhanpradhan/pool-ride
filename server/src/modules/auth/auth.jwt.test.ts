import { describe, expect, it } from 'vitest';
import { createAccessTokenService } from './auth.jwt.js';

const SECRET = 'unit-test-secret-that-is-long-enough-123';

describe('access tokens', () => {
  it('issues a token that verifies to the same user', async () => {
    const tokens = createAccessTokenService({ secret: SECRET, ttlMinutes: 15 });
    const { token, expiresIn } = await tokens.issue('11111111-1111-4111-8111-111111111111');

    expect(expiresIn).toBe(900);
    expect(await tokens.verify(token)).toBe('11111111-1111-4111-8111-111111111111');
  });

  it('rejects a token signed with another secret', async () => {
    const issuer = createAccessTokenService({ secret: SECRET, ttlMinutes: 15 });
    const verifier = createAccessTokenService({ secret: 'a-different-secret-that-is-also-long-enough', ttlMinutes: 15 });
    const { token } = await issuer.issue('11111111-1111-4111-8111-111111111111');

    expect(await verifier.verify(token)).toBeNull();
  });

  it('rejects garbage input without throwing', async () => {
    const tokens = createAccessTokenService({ secret: SECRET, ttlMinutes: 15 });
    expect(await tokens.verify('not.a.jwt')).toBeNull();
  });
});
