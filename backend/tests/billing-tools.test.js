import { describe, it, expect } from 'vitest';
import { businessDate, financialYear, validDay, serial, reviewFlag } from '../src/billing-tools.js';
describe('billing dates and reservations',()=>{
  it('uses Kolkata dates across the financial year boundary',()=>{
    expect(businessDate(new Date('2027-03-31T18:30:00Z'))).toBe('2027-04-01');
    expect(financialYear('2027-03-31')).toBe('26-27');
    expect(financialYear('2027-04-01')).toBe('27-28');
  });
  it('formats new numbers and rejects invalid dates',()=>{
    expect(serial('DM','26-27',101)).toBe('DM/26-27/0101');
    expect(validDay('2027-02-30')).toBe(false);
    expect(reviewFlag('2026-01-01',null,'2026-02-10')).toBeTruthy();
  });

});
