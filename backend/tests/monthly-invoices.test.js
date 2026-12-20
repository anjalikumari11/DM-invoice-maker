import { describe, expect, it } from 'vitest';
import { monthRange } from '../src/monthly-invoices.js';

describe('monthly invoice ranges', () => {
  it('uses an exclusive next-month boundary across years', () => {
    const range = monthRange('2026-12');
    expect(range.gte.toISOString()).toBe('2026-12-01T00:00:00.000Z');
    expect(range.lt.toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
  it('rejects invalid months', () => {
    expect(monthRange('2026-13')).toBeNull();
    expect(monthRange('2026-00')).toBeNull();
    expect(monthRange('invalid')).toBeNull();
  });
});
