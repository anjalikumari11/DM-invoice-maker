import PDFDocument from 'pdfkit';
import { amountInWords } from './money.js';
const rupees = (v) => `Rs. ${Number(v).toFixed(2)}`;
export function makeInvoicePdf(invoice, company) {
    return new Promise((resolve, reject) => {
        const doc = new PDFDocument({ size: 'A4', margin: 36, bufferPages: true });
        const chunks = [];
        doc.on('data', c => chunks.push(c));
        doc.on('error', reject);
        doc.on('end', () => resolve(Buffer.concat(chunks)));
        const w = doc.page.width - 72;
        doc.font('Helvetica-Bold').fontSize(16).text('TAX INVOICE', { align: 'center' }).moveDown(.5);
        doc.fontSize(15).text(company?.name || 'Dinesh Motors', { align: 'center' });
        doc.font('Helvetica').fontSize(9).text([company?.address, company?.city, company?.phone, company?.email, company?.gstin ? `GSTIN: ${company.gstin}` : null].filter(Boolean).join(' | '), { align: 'center' });
        doc.moveDown();
        doc.moveTo(36, doc.y).lineTo(36 + w, doc.y).stroke();
        const y = doc.y + 8;
        doc.font('Helvetica-Bold').text(`Invoice No: ${invoice.invoiceNumber || 'DRAFT'}`, 36, y);
        doc.font('Helvetica').text(`Date: ${new Date(invoice.invoiceDate).toLocaleDateString('en-IN')}`, 330, y);
        doc.text(`Payment terms: ${invoice.paymentTerms || '—'}`, 36, y + 16);
        doc.text(`Place of supply: ${invoice.placeOfSupply || '—'}`, 330, y + 16);
        doc.moveDown(2.2);
        doc.font('Helvetica-Bold').text('BILL TO', 36, doc.y);
        doc.font('Helvetica').text(invoice.buyerName);
        doc.text(invoice.billingAddress || '');
        doc.text(`GSTIN: ${invoice.buyerGstin || 'Unregistered'}`);
        doc.text(`State: ${invoice.buyerState || ''}  Code: ${invoice.buyerStateCode || ''}`);
        doc.moveDown(.6);
        const cols = [36, 268, 322, 366, 420, 473, 526];
        const headers = ['Description / HSN', 'Qty', 'Rate', 'Taxable', 'GST %', 'Tax', 'Total'];
        function header() { const top = doc.y; doc.rect(36, top, w, 24).fill('#eaf0f7'); doc.fillColor('#142b4a').font('Helvetica-Bold').fontSize(8); headers.forEach((h, i) => doc.text(h, cols[i] + 3, top + 7, { width: cols[i + 1] - cols[i] - 5 })); doc.fillColor('black'); doc.y = top + 25; }
        header();
        for (const it of invoice.items || []) {
            if (doc.y > 700) {
                doc.addPage();
                header();
            }
            const top = doc.y;
            doc.font('Helvetica').fontSize(8);
            doc.text(`${it.description}\nHSN/SAC: ${it.hsnSac || '—'}`, 39, top + 4, { width: 225 });
            doc.text(String(it.quantity), 271, top + 7, { width: 48 });
            doc.text(rupees(it.unitPrice), 323, top + 7, { width: 40 });
            doc.text(rupees(it.taxableAmount), 367, top + 7, { width: 50 });
            doc.text(`${it.gstRate}%`, 421, top + 7, { width: 48 });
            doc.text(rupees(Number(it.cgstAmount || 0) + Number(it.sgstAmount || 0) + Number(it.igstAmount || 0)), 474, top + 7, { width: 49 });
            doc.text(rupees(it.lineTotal), 527, top + 7, { width: 62 });
            doc.y = top + (it.description.length > 40 ? 37 : 25);
            doc.moveTo(36, doc.y).lineTo(36 + w, doc.y).strokeColor('#c7ced8').stroke();
            doc.strokeColor('black');
        }
        if (doc.y > 650)
            doc.addPage();
        doc.moveDown();
        const right = 360;
        doc.fontSize(9).font('Helvetica').text(`Taxable subtotal: ${rupees(invoice.taxableSubtotal)}`, right, doc.y, { align: 'right' });
        doc.text(`CGST: ${rupees(invoice.cgstAmount)}   SGST: ${rupees(invoice.sgstAmount)}   IGST: ${rupees(invoice.igstAmount)}`, right, doc.y + 14, { align: 'right' });
        doc.text(`Round off: ${rupees(invoice.roundOff)}`, right, doc.y + 28, { align: 'right' });
        doc.font('Helvetica-Bold').fontSize(12).text(`GRAND TOTAL: ${rupees(invoice.grandTotal)}`, right, doc.y + 44, { align: 'right' });
        doc.moveDown(3);
        doc.fontSize(9).font('Helvetica-Bold').text('Amount chargeable in words');
        doc.font('Helvetica').text(amountInWords(Number(invoice.grandTotal)));
        doc.moveDown();
        doc.moveTo(36, doc.y).lineTo(36 + w, doc.y).stroke();
        doc.moveDown(.5);
        doc.font('Helvetica-Bold').text('Bank details');
        doc.font('Helvetica').text([company?.bankName, company?.accountNumber && `A/c ${company.accountNumber}`, company?.branch, company?.ifsc && `IFSC ${company.ifsc}`].filter(Boolean).join(' | ') || 'Add bank details in Company Settings');
        doc.moveDown();
        doc.fontSize(8).text(company?.terms || 'Goods once sold are subject to the terms stated on this invoice. Please verify details at the time of receipt.');
        doc.moveDown(2);
        doc.font('Helvetica-Bold').text('Declaration', 36, doc.y);
        doc.font('Helvetica').text('We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.');
        doc.moveDown(2);
        doc.text('Authorized Signatory', { align: 'right' });
        doc.text(company?.signatory || company?.name || 'Dinesh Motors', { align: 'right' });
        doc.end();
    });
}
