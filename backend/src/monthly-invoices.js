import { isPdf, MAX_PDF_BYTES, pdfUrl } from './storage.js';
import { zipFiles } from './zip.js';

export function monthRange(month) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || Number(month.slice(0,4)) < 2000 || Number(month.slice(0,4)) > 2099) return null;
  const start = new Date(month + '-01T00:00:00Z'), end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { gte: start, lt: end };
}
async function readPdf(publicId) {
  const response = await fetch(await pdfUrl(publicId, true), { signal: AbortSignal.timeout(30000) });
  if (!response.ok || !response.body) throw Error('Unable to retrieve a saved PDF.');
  const chunks = []; let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_PDF_BYTES) throw Error('A PDF exceeds the file size limit.');
    chunks.push(Buffer.from(chunk));
  }
  const data = Buffer.concat(chunks);
  if (!isPdf(data)) throw Error('Invalid stored PDF.');
  return data;
}
export function registerMonthlyInvoiceRoutes(app, db, auth, admin) {
  const range = req => monthRange(String(req.query.month || ''));
  const where = dates => ({ documentStatus: 'FINALIZED', invoiceDate: dates });
  app.get('/api/invoices/monthly-summary', auth, admin, async (req,res) => {
    const dates = range(req);
    if (!dates) return res.status(400).json({error:'Select a valid month.'});
    try {
      const rows = await db.invoice.findMany({ where: where(dates), select: {
        id:true, invoiceNumber:true, invoiceDate:true,
        documents:{where:{cloudinaryUrl:{not:null}},select:{id:true},take:1}
      }, orderBy:{invoiceDate:'asc'} });
      res.json({ count:rows.length, available:rows.filter(r=>r.documents.length).length,
        missing:rows.filter(r=>!r.documents.length).map(r=>({id:r.id,number:r.invoiceNumber || r.id})) });
    } catch { res.status(503).json({error:'Unable to load monthly invoices.'}); }
  });
  app.get('/api/invoices/monthly-pdfs', auth, admin, async (req,res) => {
    const dates = range(req);
    if (!dates) return res.status(400).json({error:'Select a valid month.'});
    try {
      const rows = await db.invoice.findMany({where:where(dates),include:{documents:{
        where:{cloudinaryUrl:{not:null}},orderBy:{version:'desc'},take:1
      }},orderBy:{invoiceDate:'asc'},take:101});
      if (!rows.length) return res.status(404).json({error:'No issued invoices for this month.'});
      if (rows.length>100) return res.status(409).json({error:'This month exceeds the 100 PDF export limit.'});
      if (rows.some(r=>!r.documents.length)) return res.status(409).json({error:'Some invoices have no saved PDF. Save their PDFs before exporting.'});
      const files=[]; let total=0;
      for (const row of rows) {
        const data=await readPdf(row.documents[0].objectKey); total+=data.length;
        if(total>100*1024*1024) return res.status(413).json({error:'Monthly PDFs exceed the 100 MB export limit.'});
        files.push({name:(row.invoiceNumber || row.id).replace(/[^a-zA-Z0-9_-]/g,'_')+'.pdf',data});
      }
      res.set({'Content-Type':'application/zip','Content-Disposition':`attachment; filename="Dinesh-Motors-${String(req.query.month)}.zip"`,'Cache-Control':'private, no-store'}).send(zipFiles(files));
    } catch { res.status(503).json({error:'Could not retrieve all monthly PDFs. Please retry.'}); }
  });
}
