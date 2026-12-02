import { describe, expect, it } from 'vitest';
import { loadEnv } from './env.js';

describe('loadEnv', () => {
  it('applies defaults for development', () => {
    const env = loadEnv({});

    expect(env.PORT).toBe(4000);
    expect(env.MAIL_TRANSPORT).toBe('console');
    expect(env.TRUST_PROXY).toBe(false);
  });

  it('refuses the development JWT secret in production', () => {
    expect(() => loadEnv({ NODE_ENV: 'production' })).toThrow(/JWT_SECRET/);
  });

  it('accepts a real secret in production', () => {
    const env = loadEnv({ NODE_ENV: 'production', JWT_SECRET: 'a-real-production-secret-of-sufficient-length' });
    expect(env.NODE_ENV).toBe('production');
  });

  it('requires SMTP_HOST when mail is sent through SMTP', () => {
    expect(() => loadEnv({ MAIL_TRANSPORT: 'smtp' })).toThrow(/SMTP_HOST/);
  });
});
