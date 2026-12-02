import { describe, expect, it } from 'vitest';
import { ValidationError } from '../../lib/errors.js';
import { istDayWindow } from './rides.service.js';

describe('istDayWindow', () => {
  it('covers the whole IST day, starting at midnight IST', () => {
    const { start, end } = istDayWindow('2026-12-10');

    expect(start.toISOString()).toBe('2026-12-09T18:30:00.000Z');
    expect(end.toISOString()).toBe('2026-12-10T18:30:00.000Z');
  });

  it('rejects dates that do not exist', () => {
    expect(() => istDayWindow('2026-02-31')).toThrow(ValidationError);
  });
});
