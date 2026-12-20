import { businessDate, financialYear, serial } from './billing-tools.js';

// The next number is a preview. Finalization allocates it under the sequence lock.
export async function currentBillNumber(db) {
  const year = financialYear(businessDate());
  const series = (await db.companySettings.findUnique({ where: { id: 1 } }))?.invoicePrefix || 'DM';
  if (!/^[A-Za-z0-9-]{1,5}$/.test(series)) throw Error('Review the configured invoice series.');
  const seq = await db.invoiceSequence.findUnique({ where: { financialYear_prefix: { financialYear: year, prefix: series } } });
  return { currentNumber: serial(series, year, seq?.nextNumber || 1) };
}
export function registerCurrentBillNumberRoute(app, db, auth, editable) {
  app.get('/api/invoices/current-number', auth, editable, async (_req, res) => {
    try { res.json(await currentBillNumber(db)); }
    catch { res.status(503).json({ error: 'Unable to load the current bill number.' }); }
  });
}
