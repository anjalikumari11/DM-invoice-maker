import { registerMonthlyInvoiceRoutes } from './monthly-invoices.js';
import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { z } from 'zod';
import { PrismaClient, Role, DocumentStatus } from '../generated/invoice-bill-client/index.js';
import { calculateInvoice } from './money.js';
import { registerCurrentBillNumberRoute } from './bill-numbers.js';
import { registerBillingRoutes, businessDate, financialYear, serial, validDay, reviewFlag, paymentMethods, audit } from './billing-tools.js';
import { makeInvoicePdf } from './pdf.js';
import { zipFiles } from './zip.js';
import { CloudinaryAssetNotFoundError, deletePdf, invoicePublicId, isPdf, savePdf, pdfUrl } from './storage.js';
const db = new PrismaClient(), app = express(), secret = process.env.JWT_SECRET || 'development-only-change-me';
const frontendOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173').split(',').map(origin => origin.trim()).filter(Boolean);
app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
    origin: (origin, callback) => {
        if (!origin || frontendOrigins.includes(origin))
            return callback(null, true); callback(new Error('Origin is not allowed by CORS.'));
    }, credentials: true
}));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
const auth = (req, res, next) => {
    try {
        const token = req.cookies?.session;
        if (!token)
            throw Error();
        req.user = jwt.verify(token, secret);
        next();
    }
    catch {
        res.status(401).json({ error: 'Please sign in to continue.' });
    }
};
const allow = (...roles) => (req, res, next) => req.user && roles.includes(req.user.role) ? next() : res.status(403).json({ error: 'You do not have permission to perform this action.' });
const editable = allow(Role.ADMIN, Role.INVOICE_STAFF), admin = allow(Role.ADMIN);
const pdfUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024, files: 1 }, fileFilter: (_req, file, done) => done(null, file.mimetype === 'application/pdf') });
const receivePdf = (req, res, next) => pdfUpload.single('file')(req, res, error => {
    if (error instanceof multer.MulterError)
        return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'PDF must be 10 MB or smaller.' : 'Upload one PDF file.' }); if (error)
        return res.status(400).json({ error: 'Invalid PDF upload.' }); next();
});
app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.post('/api/auth/login', rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false }), async (req, res) => {
    const parsed = z.object({ login: z.string().min(1), password: z.string().min(1) }).safeParse(req.body); if (!parsed.success)
        return res.status(400).json({ error: 'Enter your username/email and password.' }); const user = await db.user.findFirst({ where: { active: true, OR: [{ email: parsed.data.login }, { username: parsed.data.login }] } }); if (!user || !await bcrypt.compare(parsed.data.password, user.passwordHash))
        return res.status(401).json({ error: 'Invalid username/email or password.' }); res.cookie('session', jwt.sign({ id: user.id, role: user.role }, secret, { expiresIn: '8h' }), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 }); res.json({ user: { id: user.id, email: user.email, username: user.username, role: user.role } });
});
app.post('/api/auth/logout', (_req, res) => { res.clearCookie('session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax' }); res.status(204).end(); });
app.get('/api/auth/me', auth, async (req, res) => {
    const user = await db.user.findUnique({ where: { id: req.user.id }, select: { id: true, email: true, username: true, role: true, active: true } }); if (!user?.active)
        return res.status(401).json({ error: 'Account disabled.' }); res.json({ user });
});
app.get('/api/dashboard', auth, async (_req, res) => { const now = new Date(), month = new Date(now.getFullYear(), now.getMonth(), 1); const [total, monthly, totals, recent] = await Promise.all([db.invoice.count({ where: { documentStatus: DocumentStatus.FINALIZED } }), db.invoice.count({ where: { documentStatus: DocumentStatus.FINALIZED, invoiceDate: { gte: month } } }), db.invoice.aggregate({ where: { documentStatus: DocumentStatus.FINALIZED, invoiceDate: { gte: month } }, _sum: { taxableSubtotal: true, cgstAmount: true, sgstAmount: true, igstAmount: true, grandTotal: true } }), db.invoice.findMany({ where: { documentStatus: { not: DocumentStatus.CANCELLED } }, orderBy: { invoiceDate: 'desc' }, take: 8, include: { items: true } })]); res.json({ total, monthly, totals, recent }); });
app.get('/api/company/defaults', auth, async (_req, res) => { const company = await db.companySettings.findUnique({ where: { id: 1 }, select: { paymentTerms: true } }); res.json({ paymentTerms: company?.paymentTerms || '30 days' }); });
app.get('/api/company', auth, admin, async (_req, res) => res.json({ company: await db.companySettings.findUnique({ where: { id: 1 } }) }));
const companyInput = z.object({
    name: z.string().trim().min(1).max(191), address: z.string().max(5000).nullable().optional(),
    city: z.string().max(191).nullable().optional(), state: z.string().max(191).nullable().optional(),
    pinCode: z.string().max(20).nullable().optional(), phone: z.string().max(50).nullable().optional(),
    email: z.string().max(191).nullable().optional(), website: z.string().max(191).nullable().optional(),
    gstin: z.string().max(20).nullable().optional(), stateCode: z.string().max(10).nullable().optional(),
    bankName: z.string().max(191).nullable().optional(), accountNumber: z.string().max(100).nullable().optional(),
    branch: z.string().max(191).nullable().optional(), ifsc: z.string().max(30).nullable().optional(),
    signatory: z.string().max(191).nullable().optional(), invoicePrefix: z.string().trim().min(1).max(30).optional(),
    terms: z.string().max(5000).nullable().optional(), paymentTerms: z.string().max(191).nullable().optional(),
    roundOff: z.boolean().optional(), logoImage: z.string().nullable().optional(), signatureImage: z.string().nullable().optional()
}).strict();
function validCompanyImage(value) {
    if (value == null || value === '') return true;
    const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
    if (!match) return false;
    const bytes = Buffer.from(match[2], 'base64');
    if (bytes.length > 500 * 1024) return false;
    return match[1] === 'png' ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) : bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
}
app.put('/api/company', auth, admin, async (req, res) => {
    const parsed = companyInput.safeParse(req.body);
    if (!parsed.success || !validCompanyImage(parsed.data?.logoImage) || !validCompanyImage(parsed.data?.signatureImage))
        return res.status(400).json({ error: 'Enter valid company details and PNG or JPEG images under 500 KB each.' });
    const company = await db.companySettings.upsert({ where: { id: 1 }, create: { id: 1, ...parsed.data }, update: parsed.data });
    res.json({ company });
});
app.get('/api/customers', auth, async (req, res) => { const q = String(req.query.q || ''); res.json(await db.customer.findMany({ where: q ? { OR: [{ name: { contains: q } }, { gstin: { contains: q } }, { phone: { contains: q } }] } : {}, take: 50, orderBy: { name: 'asc' } })); });
app.post('/api/customers', auth, editable, async (req, res) => {
    const data = z.object({ name: z.string().min(1), gstin: z.string().optional(), billingAddress: z.string().optional(), shippingAddress: z.string().optional(), state: z.string().optional(), stateCode: z.string().optional(), phone: z.string().optional(), email: z.string().email().optional().or(z.literal('')) }).safeParse(req.body); if (!data.success)
        return res.status(400).json({ error: 'Enter a customer name and valid details.' }); res.status(201).json(await db.customer.create({ data: data.data }));
});
app.get('/api/invoices', auth, async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1), size = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20)), q = String(req.query.q || '').trim(); const where = {}; if (req.query.status)
        where.documentStatus = String(req.query.status); if (req.query.paymentStatus)
        where.paymentStatus = String(req.query.paymentStatus);
    if (req.query.paymentMethod && paymentMethods.includes(String(req.query.paymentMethod))) where.paymentMethod = String(req.query.paymentMethod); if (req.query.financialYear)
        where.financialYear = String(req.query.financialYear); if (req.query.customerId)
        where.customerId = String(req.query.customerId); if (req.query.createdById)
        where.createdById = String(req.query.createdById); if (req.query.from || req.query.to)
        where.invoiceDate = { ...(req.query.from ? { gte: new Date(String(req.query.from)) } : {}), ...(req.query.to ? { lte: new Date(`${req.query.to}T23:59:59.999Z`) } : {}) }; if (req.query.minAmount || req.query.maxAmount)
        where.grandTotal = { ...(req.query.minAmount ? { gte: Number(req.query.minAmount) } : {}), ...(req.query.maxAmount ? { lte: Number(req.query.maxAmount) } : {}) }; if (req.query.gstin)
        where.buyerGstin = { contains: String(req.query.gstin).toUpperCase() }; if (q)
        where.OR = [{ invoiceNumber: { contains: q } }, { buyerName: { contains: q } }, { buyerGstin: { contains: q } }, { customer: { phone: { contains: q } } }, { items: { some: { OR: [{ hsnSac: { contains: q } }, { description: { contains: q } }] } } }]; const sort = String(req.query.sort || 'date'); const orderBy = sort === 'number' ? { invoiceNumber: 'desc' } : sort === 'customer' ? { buyerName: 'asc' } : sort === 'amount' ? { grandTotal: 'desc' } : { invoiceDate: 'desc' }; const [total, rows, agg] = await Promise.all([db.invoice.count({ where }), db.invoice.findMany({ where, orderBy, skip: (page - 1) * size, take: size, include: { items: true, documents: { select: { id: true } }, createdBy: { select: { username: true } } } }), db.invoice.aggregate({ where, _sum: { taxableSubtotal: true, cgstAmount: true, sgstAmount: true, igstAmount: true, grandTotal: true } })]); res.json({ rows, total, page, pageSize: size, pages: Math.ceil(total / size), totals: agg._sum });
});
app.get('/api/admin/invoices', auth, admin, async (req, res) => {
    const page = Math.max(1, Number(req.query.page) || 1), pageSize = Math.min(100, Math.max(1, Number(req.query.pageSize) || 20)), q = String(req.query.q || '').trim(); const where = { documentStatus: DocumentStatus.FINALIZED }; if (q)
        where.OR = [{ invoiceNumber: { contains: q } }, { buyerName: { contains: q } }, { buyerGstin: { contains: q } }, { customer: { is: { phone: { contains: q } } } }]; const [total, rows] = await Promise.all([db.invoice.count({ where }), db.invoice.findMany({ where, orderBy: [{ invoiceDate: 'desc' }, { createdAt: 'desc' }], skip: (page - 1) * pageSize, take: pageSize, include: { customer: { select: { phone: true } }, documents: { select: { id: true, cloudinaryUrl: true, objectKey: true }, orderBy: { version: 'desc' }, take: 1 } } })]); res.json({ rows: rows.map((row) => { const { customer, documents, ...invoice } = row; return { ...invoice, customerPhone: customer?.phone || null, hasPdf: Boolean(documents[0]?.cloudinaryUrl), legacyPdf: Boolean(documents[0] && !documents[0]?.cloudinaryUrl), pdfStatus: invoice.pdfStatus }; }), total, page, pageSize, pages: Math.ceil(total / pageSize) });
});
app.get('/api/admin/invoices/:id/download', auth, admin, async (req, res) => {
    const doc = await db.invoiceDocument.findFirst({ where: { invoiceId: String(req.params.id), cloudinaryUrl: { not: null } }, orderBy: { version: 'desc' } }); if (!doc)
        return res.status(404).json({ error: 'No Cloudinary PDF is available for this invoice. Migrate existing PDFs if this is an older document.' }); try {
            res.json({ url: await pdfUrl(doc.objectKey, true), expiresIn: 300 });
        }
    catch (e) {
        if (e instanceof CloudinaryAssetNotFoundError)
            return res.status(404).json({ error: e.message });
        res.status(503).json({ error: e instanceof Error ? e.message : 'Cloudinary PDF storage is unavailable.' });
    }
});
app.get('/api/admin/invoices/:id/view', auth, admin, async (req, res) => {
    const doc = await db.invoiceDocument.findFirst({ where: { invoiceId: String(req.params.id), cloudinaryUrl: { not: null } }, orderBy: { version: 'desc' } }); if (!doc)
        return res.status(404).json({ error: 'No Cloudinary PDF is available for this invoice.' }); try {
            res.json({ url: await pdfUrl(doc.objectKey), expiresIn: 300 });
        }
    catch (e) {
        if (e instanceof CloudinaryAssetNotFoundError)
            return res.status(404).json({ error: e.message });
        res.status(503).json({ error: e instanceof Error ? e.message : 'Cloudinary PDF storage is unavailable.' });
    }
});
app.post('/api/admin/invoices/:id/pdf', auth, admin, receivePdf, async (req, res) => {
    if (!req.file)
        return res.status(400).json({ error: 'Attach a PDF file in the "file" field.' }); const bytes = req.file.buffer; if (!isPdf(bytes))
        return res.status(400).json({ error: 'The uploaded file does not contain a valid PDF header.' }); const invoice = await db.invoice.findUnique({ where: { id: String(req.params.id) }, include: { documents: true } }); if (!invoice)
        return res.status(404).json({ error: 'Invoice not found.' }); if (invoice.documentStatus !== DocumentStatus.FINALIZED || !invoice.invoiceNumber)
        return res.status(409).json({ error: 'Only numbered, finalized invoices can have a PDF uploaded.' }); if (invoice.documents.length)
        return res.status(409).json({ error: 'A PDF is already saved for this invoice.' }); const publicId = invoicePublicId(invoice.invoiceNumber, invoice.id, 1, invoice.invoiceDate); let uploaded = false; try {
            const metadata = await savePdf(publicId, bytes);
            uploaded = true;
            const document = await db.invoiceDocument.create({ data: { invoiceId: invoice.id, objectKey: metadata.publicId, cloudinaryUrl: metadata.secureUrl, version: 1, fileSize: metadata.fileSize, checksum: metadata.checksum } });
            await db.invoice.update({ where: { id: invoice.id }, data: { pdfStatus: 'uploaded', pdfUploadedAt: new Date() } });
            res.status(201).json({ id: document.id, invoiceId: invoice.id, invoiceNumber: invoice.invoiceNumber, cloudinaryUrl: document.cloudinaryUrl, publicId: document.objectKey });
        }
    catch (e) {
        if (uploaded)
            await deletePdf(publicId).catch(cleanup => console.error('Cloudinary orphan cleanup failed:', cleanup));
        if (e instanceof Error && /duplicate|unique/i.test(e.message))
            return res.status(409).json({ error: 'A PDF is already stored for this invoice.' });
        res.status(503).json({ error: e instanceof Error ? `Unable to save invoice PDF: ${e.message}` : 'Unable to save invoice PDF.' });
    }
});
app.delete('/api/admin/invoices/:id/pdf', auth, admin, async (req, res) => {
    const document = await db.invoiceDocument.findFirst({ where: { invoiceId: String(req.params.id) }, orderBy: { version: 'desc' } }); if (!document)
        return res.status(404).json({ error: 'Invoice PDF record not found.' }); if (!document.cloudinaryUrl)
        return res.status(409).json({ error: 'This PDF is still in the previous storage provider. Migrate it to Cloudinary before deleting it.' }); try {
            const result = await deletePdf(document.objectKey);
            await db.$transaction([db.invoiceDocument.delete({ where: { id: document.id } }), db.invoice.update({ where: { id: document.invoiceId }, data: { pdfStatus: 'pending', pdfUploadedAt: null } })]);
            res.json({ deleted: true, alreadyMissing: result === 'not found' });
        }
    catch (e) {
        res.status(503).json({ error: e instanceof Error ? `PDF was not removed from Cloudinary; its database record was preserved: ${e.message}` : 'PDF deletion failed. The database record was preserved.' });
    }
});
const invoiceInput = z.object({ invoiceDate: z.string(), financialYear: z.string().min(4), buyerName: z.string().min(1), buyerGstin: z.string().optional(), billingAddress: z.string().optional(), shippingAddress: z.string().optional(), buyerState: z.string().optional(), buyerStateCode: z.string().optional(), placeOfSupply: z.string().optional(), customerId: z.string().optional(), paymentTerms: z.string().optional(), supplierReference: z.string().optional(), otherReferences: z.string().optional(), buyerOrderNumber: z.string().optional(), termsOfDelivery: z.string().optional(), transportMode: z.string().optional(), vehicleNumber: z.string().max(100).optional(), gstMode: z.enum(['CGST_SGST', 'IGST']).optional(), oldBatteryLess: z.coerce.number().finite().nonnegative().max(999999999999).optional(), transactionDate: z.string().refine(validDay).optional(), supplyDate: z.string().refine(validDay).nullable().optional(), paymentMethod: z.enum(paymentMethods).optional(), reverseCharge: z.boolean().optional(), items: z.array(z.object({ description: z.string(), hsnSac: z.string().optional(), quantity: z.coerce.number(), unitPrice: z.coerce.number(), discount: z.coerce.number().optional(), gstRate: z.coerce.number() })).min(1) });
// Preview unsaved invoices using the same server calculations and PDF renderer.
app.post('/api/invoices/preview', auth, editable, async (req, res) => {
    const parsed = invoiceInput.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Enter valid invoice details and items first.' });
    try {
        const d = parsed.data, company = await db.companySettings.findUnique({ where: { id: 1 } });
        const intra = d.gstMode ? d.gstMode === 'CGST_SGST' : Boolean(company?.stateCode && d.buyerStateCode && company.stateCode === d.buyerStateCode);
        const calc = calculateInvoice(d.items, intra, company?.roundOff ?? true, d.oldBatteryLess || 0);
        const pdf = await makeInvoicePdf({ ...d, ...calc, invoiceNumber: 'DRAFT' }, company);
        res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="Dinesh-Motors-Draft.pdf"', 'Cache-Control': 'private, no-store' }).send(pdf);
    } catch (error) {
        res.status(400).json({ error: error instanceof Error ? error.message : 'Could not generate the PDF preview.' });
    }
});
registerCurrentBillNumberRoute(app, db, auth, editable);
registerMonthlyInvoiceRoutes(app, db, auth, admin);
registerBillingRoutes(app, db, auth, editable, admin);
app.post('/api/invoices/bulk-pdf', auth, admin, async (req, res) => {
    const p = z.array(z.string().min(1)).min(1).max(20).safeParse(req.body?.ids);
    if (!p.success) return res.status(400).json({ error: 'Select up to 20 invoices.' });
    try {
        const rows = await db.invoice.findMany({ where: { id: { in: [...new Set(p.data)] }, documentStatus: DocumentStatus.FINALIZED }, include: { documents: { where: { cloudinaryUrl: { not: null } }, orderBy: { version: 'desc' }, take: 1 } } });
        if (rows.length !== new Set(p.data).size || rows.some(r => !r.documents.length)) return res.status(404).json({ error: 'A selected invoice has no saved PDF.' });
        const files = [];
        for (const row of rows) {
            const response = await fetch(await pdfUrl(row.documents[0].objectKey, true), { signal: AbortSignal.timeout(30000) });
            if (!response.ok) throw Error('Unable to retrieve a saved PDF.');
            const data = Buffer.from(await response.arrayBuffer());
            if (!isPdf(data) || data.length > 10 * 1024 * 1024) throw Error('Invalid stored PDF.');
            files.push({ name: (row.invoiceNumber || row.id).replace(/[^a-zA-Z0-9_-]/g, '_') + '.pdf', data });
        }
        res.set({ 'Content-Type': 'application/zip', 'Content-Disposition': 'attachment; filename="Dinesh-Motors-Invoices.zip"', 'Cache-Control': 'private, no-store' }).send(zipFiles(files));
    } catch { res.status(503).json({ error: 'Could not download the selected PDFs.' }); }
});
app.post(['/api/invoices', '/api/invoices/create'], auth, editable, async (req, res) => {
    const parsed = invoiceInput.safeParse(req.body); if (!parsed.success)
        return res.status(400).json({ error: 'Check invoice details and line items.' }); try {
            const d = parsed.data, company = await db.companySettings.findUnique({ where: { id: 1 } }), intra = d.gstMode ? d.gstMode === 'CGST_SGST' : Boolean(company?.stateCode && d.buyerStateCode && company.stateCode === d.buyerStateCode), calc = calculateInvoice(d.items, intra, company?.roundOff ?? true, d.oldBatteryLess || 0);
            const saved = await db.$transaction(async (rawTx) => { const tx = rawTx; const invoice = await tx.invoice.create({ data: { financialYear: financialYear(businessDate()), invoiceDate: new Date(businessDate()), transactionDate: d.transactionDate ? new Date(d.transactionDate) : new Date(businessDate()), supplyDate: d.supplyDate ? new Date(d.supplyDate) : null, paymentMethod: d.paymentMethod, buyerName: d.buyerName, buyerGstin: d.buyerGstin, billingAddress: d.billingAddress, shippingAddress: d.shippingAddress, buyerState: d.buyerState, buyerStateCode: d.buyerStateCode, supplierGstin: company?.gstin, placeOfSupply: d.placeOfSupply, customerId: d.customerId, paymentTerms: d.paymentTerms, supplierReference: d.supplierReference, otherReferences: d.otherReferences, buyerOrderNumber: d.buyerOrderNumber, termsOfDelivery: d.termsOfDelivery, transportMode: d.transportMode, vehicleNumber: d.vehicleNumber, gstMode: d.gstMode, oldBatteryLess: d.oldBatteryLess || 0, reverseCharge: d.reverseCharge, createdById: req.user.id, updatedById: req.user.id, ...calc, items: { create: calc.items } } }); await tx.auditLog.create({ data: { userId: req.user.id, action: 'invoice.draft.created', entityType: 'invoice', entityId: invoice.id } }); return invoice; });
            res.status(201).json(await db.invoice.findUnique({ where: { id: saved.id }, include: { items: true } }));
        }
    catch (e) {
        res.status(400).json({ error: e instanceof Error && /^(Add at least one|Each item needs|An item discount|Old battery deduction)/.test(e.message) ? e.message : 'Unable to save invoice. Check the details and try again.' });
    }
});
app.get('/api/invoices/:id', auth, async (req, res) => {
    const invoice = await db.invoice.findUnique({ where: { id: String(req.params.id) }, include: { items: true, documents: { orderBy: { version: 'desc' } }, createdBy: { select: { username: true } }, updatedBy: { select: { username: true } } } }); if (!invoice)
        return res.status(404).json({ error: 'Invoice not found.' }); res.json(invoice);
});
app.put('/api/invoices/:id', auth, editable, async (req, res) => {
    const parsed = invoiceInput.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Check invoice details and items.' });
    try {
        const d = parsed.data, company = await db.companySettings.findUnique({ where: { id: 1 } });
        const intra = d.gstMode ? d.gstMode === 'CGST_SGST' : Boolean(company?.stateCode && d.buyerStateCode && company.stateCode === d.buyerStateCode);
        const calc = calculateInvoice(d.items, intra, company?.roundOff ?? true, d.oldBatteryLess || 0);
        const result = await db.$transaction(async tx => {
            await tx.$queryRaw`SELECT "id" FROM "Invoice" WHERE "id" = ${req.params.id} FOR UPDATE`;
            const old = await tx.invoice.findUnique({ where: { id: req.params.id }, include: { items: true } });
            if (!old || old.documentStatus !== DocumentStatus.DRAFT) return null;
            const updated = await tx.invoice.update({ where: { id: old.id }, data: { buyerName: d.buyerName, buyerGstin: d.buyerGstin, billingAddress: d.billingAddress, shippingAddress: d.shippingAddress, buyerState: d.buyerState, buyerStateCode: d.buyerStateCode, placeOfSupply: d.placeOfSupply, paymentTerms: d.paymentTerms, paymentMethod: d.paymentMethod, transactionDate: d.transactionDate ? new Date(d.transactionDate) : undefined, supplyDate: d.supplyDate ? new Date(d.supplyDate) : null, vehicleNumber: d.vehicleNumber, gstMode: d.gstMode, oldBatteryLess: d.oldBatteryLess || 0, updatedById: req.user.id, ...calc, items: { deleteMany: {}, create: calc.items } }, include: { items: true } });
            await audit(tx, req.user.id, 'invoice.draft.updated', 'invoice', old.id, { before: JSON.parse(JSON.stringify(old)), after: d }); return updated;
        });
        return result ? res.json(result) : res.status(409).json({ error: 'Only existing drafts can be edited.' });
    } catch (error) { return res.status(400).json({ error: error.message?.startsWith('Old battery') ? error.message : 'Unable to update draft.' }); }
});
app.post('/api/invoices/:id/retry-upload', auth, admin, async (req, res) => {
    const id = String(req.params.id); let uploadedPublicId; try {
        const invoice = await db.invoice.findUnique({ where: { id }, include: { items: true, documents: { orderBy: { version: 'desc' } } } });
        if (!invoice)
            return res.status(404).json({ error: 'Invoice not found.' });
        if (invoice.documentStatus !== DocumentStatus.FINALIZED || !invoice.invoiceNumber)
            return res.status(409).json({ error: 'Only numbered, finalized invoices can have a PDF uploaded.' });
        if (invoice.documents.some((d) => d.cloudinaryUrl))
            return res.status(409).json({ error: 'A PDF is already saved for this invoice.' });
        if (invoice.documents.length)
            return res.status(409).json({ error: 'This PDF is in legacy storage; migrate it before retrying.' });
        const company = await db.companySettings.findUnique({ where: { id: 1 } }), buffer = await makeInvoicePdf(invoice, company);
        if (!isPdf(buffer))
            throw new Error('PDF generation returned an invalid file.');
        const publicId = invoicePublicId(invoice.invoiceNumber, invoice.id, 1, invoice.invoiceDate), metadata = await savePdf(publicId, buffer);
        uploadedPublicId = metadata.publicId;
        const [, updated] = await db.$transaction([db.invoiceDocument.create({ data: { invoiceId: id, objectKey: metadata.publicId, cloudinaryUrl: metadata.secureUrl, version: 1, fileSize: metadata.fileSize, checksum: metadata.checksum } }), db.invoice.update({ where: { id }, data: { pdfStatus: 'uploaded', pdfUploadedAt: new Date() } })]);
        uploadedPublicId = undefined;
        res.status(201).json({ invoiceNumber: invoice.invoiceNumber, pdfStatus: updated.pdfStatus });
    }
        catch (e) {
            if (uploadedPublicId)
                await deletePdf(uploadedPublicId).catch(cleanup => console.error('Cloudinary orphan cleanup failed:', cleanup));
            await db.invoice.update({ where: { id }, data: { pdfStatus: 'failed', pdfUploadedAt: null } }).catch(() => { });
            res.status(503).json({ error: e instanceof Error ? `PDF upload retry failed: ${e.message}` : 'PDF upload retry failed.' });
        }
});
app.post('/api/invoices/:id/finalize', auth, admin, async (req, res) => {
    let uploadedPublicId;
    try {
        let invoice = await db.invoice.findUnique({ where: { id: String(req.params.id) }, include: { items: true, documents: { orderBy: { version: 'desc' } } } });
        if (!invoice)
            return res.status(404).json({ error: 'Invoice not found.' });
        if (invoice.documentStatus === DocumentStatus.CANCELLED)
            return res.status(409).json({ error: 'Cancelled invoices cannot be finalized.' });
        if (invoice.documentStatus === DocumentStatus.DRAFT) {
            invoice = await db.$transaction(async tx => {
                await tx.$queryRaw`SELECT "id" FROM "Invoice" WHERE "id" = ${invoice.id} FOR UPDATE`;
                const current = await tx.invoice.findUnique({ where: { id: invoice.id } });
                if (current.documentStatus !== DocumentStatus.DRAFT) return tx.invoice.findUnique({ where: { id: current.id }, include: { items: true, documents: true } });
                const day = businessDate(), year = financialYear(day), prefix = (await tx.companySettings.findUnique({ where: { id: 1 } }))?.invoicePrefix || 'DM';
                if (current.transactionDate && current.transactionDate.toISOString().slice(0, 10) > day) throw Error('A future transaction cannot be issued.');
                if (current.supplyDate && current.supplyDate.toISOString().slice(0, 10) > day) throw Error('A future supply cannot be issued.');
                if (!/^[A-Za-z0-9-]{1,5}$/.test(prefix)) throw Error('Configure an invoice prefix of up to 5 letters, digits or hyphens.');
                const seq = await tx.invoiceSequence.upsert({ where: { financialYear_prefix: { financialYear: year, prefix } }, create: { financialYear: year, prefix, nextNumber: 2 }, update: { nextNumber: { increment: 1 } } });
                const invoiceNumber = serial(prefix, year, seq.nextNumber - 1), issuedAt = new Date();
                if (invoiceNumber.length > 16) throw Error('Invoice number exceeds 16 characters. Review the series with your accountant.');
                if (await tx.historicalInvoiceImport.findFirst({ where: { financialYear: year, originalNumber: invoiceNumber } })) throw Error('This number is recorded in the historical register. Review the series.');
                const updated = await tx.invoice.update({ where: { id: current.id }, data: { invoiceNumber, financialYear: year, invoiceDate: new Date(day), issuedAt, finalizedAt: issuedAt, documentStatus: DocumentStatus.FINALIZED, updatedById: req.user.id } });
                await audit(tx, req.user.id, 'invoice.finalized', 'invoice', current.id, { invoiceNumber, issuedAt: issuedAt.toISOString(), review: reviewFlag(current.transactionDate?.toISOString().slice(0, 10), current.supplyDate?.toISOString().slice(0, 10)) });
                return tx.invoice.findUnique({ where: { id: updated.id }, include: { items: true, documents: true } });
            });
        }
        if (!invoice.documents?.length) {
            const company = await db.companySettings.findUnique({ where: { id: 1 } }), buffer = await makeInvoicePdf(invoice, company);
            if (!isPdf(buffer))
                throw new Error('PDF generation returned an invalid file.');
            const publicId = invoicePublicId(invoice.invoiceNumber, invoice.id, 1, invoice.invoiceDate);
            const metadata = await savePdf(publicId, buffer);
            uploadedPublicId = metadata.publicId;
            await db.$transaction([db.invoiceDocument.create({ data: { invoiceId: invoice.id, objectKey: metadata.publicId, cloudinaryUrl: metadata.secureUrl, version: 1, fileSize: metadata.fileSize, checksum: metadata.checksum } }), db.invoice.update({ where: { id: invoice.id }, data: { pdfStatus: 'uploaded', pdfUploadedAt: new Date() } })]);
        }
        res.json(await db.invoice.findUnique({ where: { id: String(req.params.id) }, include: { items: true, documents: true } }));
    }
    catch (e) {
        if (uploadedPublicId)
            await deletePdf(uploadedPublicId).catch(cleanup => console.error('Cloudinary orphan cleanup failed:', cleanup));
        await db.invoice.update({ where: { id: String(req.params.id) }, data: { pdfStatus: 'failed', pdfUploadedAt: null } }).catch(() => { });
        res.status(503).json({ error: e instanceof Error ? `Invoice saved; PDF finalization needs attention: ${e.message}` : 'PDF finalization failed. Retry safely.' });
    }
});
app.get('/api/invoices/:id/pdf', auth, admin, async (req, res) => {
    const doc = await db.invoiceDocument.findFirst({ where: { invoiceId: String(req.params.id), cloudinaryUrl: { not: null } }, orderBy: { version: 'desc' } }); if (!doc)
        return res.status(404).json({ error: 'No Cloudinary PDF is available yet.' }); try {
            res.json({ url: await pdfUrl(doc.objectKey), expiresIn: 300 });
        }
    catch (e) {
        if (e instanceof CloudinaryAssetNotFoundError)
            return res.status(404).json({ error: e.message });
        res.status(503).json({ error: e instanceof Error ? e.message : 'Cloudinary PDF storage is unavailable.' });
    }
});
app.post('/api/invoices/:id/cancel', auth, admin, async (req, res) => {
    const reason = z.string().min(5).safeParse(req.body?.reason); if (!reason.success)
        return res.status(400).json({ error: 'Enter a cancellation reason of at least 5 characters.' }); const result = await db.$transaction(async (rawTx) => {
            const tx = rawTx; const old = await tx.invoice.findUnique({ where: { id: String(req.params.id) } }); if (!old || old.documentStatus !== DocumentStatus.FINALIZED)
                throw Error('Only finalized invoices can be cancelled.'); const updated = await tx.invoice.update({ where: { id: old.id }, data: { documentStatus: DocumentStatus.CANCELLED, cancelledAt: new Date(), updatedById: req.user.id } }); await tx.auditLog.create({ data: { userId: req.user.id, action: 'invoice.cancelled', entityType: 'invoice', entityId: old.id, details: { reason: reason.data } } }); return updated;
        }); res.json(result);
});
app.get('/api/invoices/export.csv', auth, async (req, res) => { const rows = await db.invoice.findMany({ where: { documentStatus: { not: DocumentStatus.CANCELLED } }, orderBy: { invoiceDate: 'desc' }, take: 10000 }); const esc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`; res.type('text/csv').attachment('invoices.csv').send(['Invoice No,Date,Customer,GSTIN,Taxable,GST,Total,Status', ...rows.map((i) => [i.invoiceNumber, i.invoiceDate.toISOString().slice(0, 10), i.buyerName, i.buyerGstin, i.taxableSubtotal, Number(i.cgstAmount) + Number(i.sgstAmount) + Number(i.igstAmount), i.grandTotal, i.paymentStatus].map(esc).join(','))].join('\r\n')); });
app.post('/api/admin/users', auth, admin, async (req, res) => {
    const d = z.object({ username: z.string().min(3), email: z.string().email(), password: z.string().min(12), role: z.nativeEnum(Role) }).safeParse(req.body); if (!d.success)
        return res.status(400).json({ error: 'Provide a username, email, 12-character password and role.' }); const u = await db.user.create({ data: { ...d.data, passwordHash: await bcrypt.hash(d.data.password, 12) } }); res.status(201).json({ id: u.id, username: u.username, email: u.email, role: u.role });
});
app.get('/api/admin/users', auth, admin, async (_req, res) => res.json(await db.user.findMany({ select: { id: true, username: true, email: true, role: true, active: true, createdAt: true }, orderBy: { createdAt: 'desc' } })));
app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'An unexpected server error occurred.' }); });
const port = Number(process.env.PORT || 4000);
app.listen(port, "0.0.0.0", () => console.log(`Dinesh Motors API listening on ${port}`));
