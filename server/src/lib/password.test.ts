import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';
import { normalizeIndianPhone } from './phone.js';

describe('password hashing', () => {
  it('verifies the right password and rejects the wrong one', async () => {
    const hash = await hashPassword('Passw0rd!');

    expect(hash.startsWith('scrypt$')).toBe(true);
    expect(await verifyPassword('Passw0rd!', hash)).toBe(true);
    expect(await verifyPassword('Passw0rd?', hash)).toBe(false);
  });

  it('uses a new salt each time, so equal passwords get different hashes', async () => {
    expect(await hashPassword('Passw0rd!')).not.toBe(await hashPassword('Passw0rd!'));
  });

  it('returns false for a malformed stored hash instead of throwing', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
  });
});

describe('normalizeIndianPhone', () => {
  it.each([
    ['9876500001', '+919876500001'],
    ['+91 98765 00001', '+919876500001'],
    ['91-98765-00001', '+919876500001'],
    ['(+91) 9876500001', '+919876500001'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeIndianPhone(input)).toBe(expected);
  });

  it.each(['12345', '5876500001', '+1 2025550123', 'abc'])('rejects %s', (input) => {
    expect(normalizeIndianPhone(input)).toBeNull();
  });
});
