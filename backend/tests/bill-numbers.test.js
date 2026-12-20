import { describe, expect, it, vi } from 'vitest';
import { currentBillNumber } from '../src/bill-numbers.js';
import { businessDate, financialYear } from '../src/billing-tools.js';

describe('current bill number', () => {
  it('reads the statutory sequence without advancing it', async () => {
    const db = {
      companySettings: { findUnique: vi.fn(async () => ({ invoicePrefix: 'DM' })) },
      invoiceSequence: { findUnique: vi.fn(async () => ({ nextNumber: 7 })) }
    };
    const year = financialYear(businessDate());
    expect(await currentBillNumber(db)).toEqual({ currentNumber: 'DM/' + year + '/0007' });
    expect(db.invoiceSequence.findUnique).toHaveBeenCalledWith({
      where: { financialYear_prefix: { financialYear: year, prefix: 'DM' } }
    });
  });
  it('previews the first number for a new year without writing a sequence', async () => {
    const db = { companySettings: { findUnique: async () => null }, invoiceSequence: { findUnique: async () => null } };
    expect((await currentBillNumber(db)).currentNumber).toBe('DM/' + financialYear(businessDate()) + '/0001');
  });
});
