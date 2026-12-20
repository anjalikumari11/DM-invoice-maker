import { describe, expect, it } from 'vitest';
import { makeInvoicePdf } from '../src/pdf.js';
import { invoicePublicId, isPdf } from '../src/storage.js';
describe('invoice PDF storage helpers', () => {
    it('recognizes PDF signatures and rejects other content', () => {
        expect(isPdf(Buffer.from('%PDF-1.7\ncontent'))).toBe(true);
        expect(isPdf(Buffer.from('not a pdf'))).toBe(false);
    });
    it('generates a PDF using the existing invoice renderer', async () => {
        const pdf = await makeInvoicePdf({
            invoiceNumber: 'TEST-001', invoiceDate: new Date('2026-12-07'), buyerName: 'Sample Customer',
            items: [], taxableSubtotal: 0, cgstAmount: 0, sgstAmount: 0, igstAmount: 0, roundOff: 0, grandTotal: 0,
        }, null);
        expect(isPdf(pdf)).toBe(true);
        expect(pdf.length).toBeGreaterThan(100);
    });
    it('creates unique, organized Cloudinary public IDs', () => {
        expect(invoicePublicId('DM/26-27/4', 'inv_abc123', 1, new Date('2026-12-07T00:00:00Z')))
            .toBe('dinesh-motors/invoices/2026/12/DM_26-27_4-inv_abc123-v1.pdf');
        expect(invoicePublicId('DM/26-27/4', 'inv_other', 1))
            .not.toBe(invoicePublicId('DM/26-27/4', 'inv_abc123', 1));
    });
});
