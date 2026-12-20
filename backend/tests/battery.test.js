import { describe, it, expect } from 'vitest';
import { calculateInvoice } from '../src/money.js';
describe('GST mode and old battery deduction', () => {
  const items = [{description:'Battery',quantity:1,unitPrice:1000,gstRate:18}];
  it('deducts the old battery amount after split GST', () => {
    const x=calculateInvoice(items,true,false,100);
    expect(x.cgstAmount).toBe(90); expect(x.sgstAmount).toBe(90); expect(x.igstAmount).toBe(0); expect(x.grandTotal).toBe(1080);
  });
  it('supports IGST and rounds after deduction', () => {
    const x=calculateInvoice(items,false,true,100.4);
    expect(x.igstAmount).toBe(180); expect(x.grandTotal).toBe(1080); expect(x.roundOff).toBe(0.4);
  });
  it('rejects deductions exceeding the total', () => expect(()=>calculateInvoice(items,true,false,1181)).toThrow());
});
