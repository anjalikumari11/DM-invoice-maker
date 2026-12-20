import PDFDocument from 'pdfkit';
import { amountInWords } from './money.js';

const ink = '#111111', purple = '#604b76';
const number = value => Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const date = value => value ? new Date(value).toLocaleDateString('en-GB', { timeZone: 'UTC' }).replaceAll('/', '.') : '';
function image(doc, data, x, y, width, height) {
  if (!data) return;
  try { doc.image(Buffer.from(data.split(',')[1], 'base64'), x, y, { fit: [width, height], align: 'center', valign: 'center' }); } catch { /* Skip an unreadable stored image. */ }
}

export function makeInvoicePdf(invoice, company) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0 });
    const chunks = [];
    doc.on('data', chunk => chunks.push(chunk));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    const left = 15, right = doc.page.width - 15, width = right - left;
    const line = (x, y, x2, y2, weight = 0.65) => doc.lineWidth(weight).strokeColor(ink).moveTo(x, y).lineTo(x2, y2).stroke();
    const box = (x, y, w, h) => doc.lineWidth(0.65).strokeColor(ink).rect(x, y, w, h).stroke();
    const text = (value, x, y, w, size = 8, bold = false, align = 'left', color = ink) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(size).fillColor(color)
        .text(String(value ?? ''), x, y, { width: w, align, lineBreak: true });
    };
    const proportions = [157, 49, 23, 33, 38, 24, 32, 24, 32, 24, 32, 40];
    const widths = proportions.map(n => n * width / proportions.reduce((a,b) => a+b, 0));
    const xs = [left]; widths.forEach(w => xs.push(xs.at(-1) + w));
    const tableRight = xs.at(-1);
    function tableHead(y) {
      const labels = ['Description of Goods','Hsn Code','Qty','Unit Price','Total','Rate','Amt','Rate','Amt','Rate','Amt','Total'];
      doc.rect(left,y,tableRight-left,22).fill(purple);
      const groups = [[5,7,'IGST'],[7,9,'SGST'],[9,11,'CGST']];
      for (let i=0;i<5;i++) text(labels[i],xs[i]+1,y+7,widths[i]-2,7,true,'center','#ffffff');
      text('Total',xs[11],y+7,widths[11],7,true,'center','#ffffff');
      for(const [a,b,label] of groups) text(label,xs[a],y+7,xs[b]-xs[a],7,true,'center','#ffffff');
      box(left,y,tableRight-left,34);
      for(let i=1;i<12;i++) line(xs[i],y+( [6,8,10].includes(i)?22:0),xs[i],y+34);
      line(xs[5],y+22,xs[11],y+22);
      for(let i=5;i<11;i++) text(labels[i],xs[i],y+24,widths[i],6,false,'center');
      text('Amount',xs[11],y+24,widths[11],6,false,'center');
      return y+34;
    }
    function header() {
      box(left,15,width,30); text(!invoice.invoiceNumber || invoice.invoiceNumber === 'DRAFT' ? 'DRAFT - NOT A TAX INVOICE' : 'TAX INVOICE',left,24,width,11,true,'center');
      const y=45, h=68, seller=210, logo=100, meta=width-seller-logo;
      box(left,y,width,h); line(left+seller,y,left+seller,y+h); line(right-logo,y,right-logo,y+h);
      text(company?.name || 'DINESH MOTORS',left+4,y+4,seller-8,11,true);
      text([company?.address,company?.city,company?.state,company?.pinCode].filter(Boolean).join(', '),left+4,y+19,seller-8,7,true);
      if(company?.phone) text(`Ph: ${company.phone}`,left+4,y+39,seller-8,7,true);
      text(`GSTIN No: ${company?.gstin || ''}`,left+4,y+54,seller-8,7,true);
      const mx=left+seller, half=meta/2;
      line(mx+half,y,mx+half,y+34); line(mx,y+17,right-logo,y+17); line(mx,y+34,right-logo,y+34); line(mx,y+51,right-logo,y+51);
      text('Invoice No.',mx,y+3,half,7,true,'center');text('Dated',mx+half,y+3,half,7,true,'center');
      text(invoice.invoiceNumber || 'DRAFT',mx,y+20,half,7,true,'center');text(date(invoice.invoiceDate),mx+half,y+20,half,7,true,'center');
      text(`Terms of Payment: ${invoice.paymentTerms || ''}`,mx+2,y+37,half-3,6,true);
      text(invoice.paymentMethod || 'Cash/Cheque',mx+half+2,y+37,half-3,6,true);
      text(`Suppliers Ref.: ${invoice.supplierReference || ''}`,mx+2,y+53,half-3,6,true);
      text(`Other Reference(s): ${invoice.otherReferences || ''}`,mx+half+2,y+53,half-3,6,true);
      image(doc,company?.logoImage,right-logo+8,y+5,logo-16,h-10);
      const by=y+h, bh=70;
      box(left,by,width,bh);line(left+seller,by,left+seller,by+bh);
      text('CONSIGNEE DETAILS',left+4,by+4,seller-8,8,true);
      text([invoice.buyerName,invoice.shippingAddress || invoice.billingAddress,invoice.buyerGstin && `GSTIN: ${invoice.buyerGstin}`].filter(Boolean).join('\n'),left+8,by+18,seller-16,8,false,'center');
      text([`Terms of Delivery : ${invoice.termsOfDelivery || ''}`,`Buyer’s Order No. : ${invoice.buyerOrderNumber || ''}`,`Transport mode : ${invoice.transportMode || ''}`,`Vehicle No. : ${invoice.vehicleNumber || ''}`].join('\n'),left+seller+5,by+5,width-seller-10,8,true);
      return tableHead(by+bh);
    }
    let y=header();
    const rows=invoice.items || [], bottom=625, rowHeight=23;
    function grid(from,to) {box(left,from,tableRight-left,to-from);for(let i=1;i<12;i++)line(xs[i],from,xs[i],to);}
    let start=y;
    for(const item of rows) {
      if(y+rowHeight>bottom) {grid(start,y);doc.addPage();y=header();start=y;}
      const values=[item.description + (item.hsnSac ? `\n(${item.hsnSac})` : ''),item.hsnSac || '',item.quantity,number(item.unitPrice),number(item.taxableAmount),Number(item.igstAmount)?item.gstRate:'',Number(item.igstAmount)?number(item.igstAmount):'-',Number(item.sgstAmount)?Number(item.gstRate)/2:'',Number(item.sgstAmount)?number(item.sgstAmount):'-',Number(item.cgstAmount)?Number(item.gstRate)/2:'',Number(item.cgstAmount)?number(item.cgstAmount):'-',number(item.lineTotal)];
      values.forEach((v,i)=>text(v,xs[i]+2,y+4,widths[i]-4,7,false,i===0?'center':'right'));
      y+=rowHeight;
    }
    grid(start,bottom);
    y=bottom;box(left,y,tableRight-left,15);text('Total',left,y+3,157,7,true,'right');text(number(invoice.taxableSubtotal),xs[4],y+3,widths[4],7,true,'right');text(number(invoice.grandTotal),xs[11],y+3,widths[11]-2,7,true,'right');
    const top=y+15, split=xs[8];
    box(left,top,tableRight-left,178);
    const totals=[['Total Amount Before Tax',invoice.taxableSubtotal],['Add: SGST',invoice.sgstAmount],['Add: CGST',invoice.cgstAmount],['Add: IGST',invoice.igstAmount],['Grand Total',Number(invoice.taxableSubtotal)+Number(invoice.sgstAmount)+Number(invoice.cgstAmount)+Number(invoice.igstAmount)],['Old battery less',invoice.oldBatteryLess || 0],['Round OFF: Rs.',invoice.roundOff],['Net payable',invoice.grandTotal]];
    totals.forEach(([label,value],i)=>{const ty=top+i*10;box(split,ty,tableRight-split,10);text(label,split+2,ty+1,tableRight-split-48,7,true,'right');text(number(value),tableRight-46,ty+1,43,7,true,'right');});
    text('Amount Chargeable (In Words)',left+4,top+42,split-left-8,8,true);
    text(amountInWords(Number(invoice.grandTotal)),left+4,top+55,split-left-10,8);
    text('Remarks:',left+4,top+82,split-left-8,8,true);
    text(company?.terms || 'Goods once sold will not be taken back. All warranty is given by the principal company.',left+4,top+94,split-left-10,7);
    const foot=top+126, bankX=left+185;
    line(left,foot,tableRight,foot);line(bankX,foot,bankX,top+178);line(split,foot,split,top+178);
    text('Declaration',left+4,foot+3,175,8,true);
    text('We declare that this invoice shows the actual price of the goods described and that all particulars are true and correct.',left+4,foot+14,175,7);
    text('Our Bank details:-',bankX+3,foot+3,split-bankX-6,8,true);
    text([`Bank Name : ${company?.bankName || ''}`,`Account No. : ${company?.accountNumber || ''}`,`Branch : ${company?.branch || ''}`,`IFS Code : ${company?.ifsc || ''}`].join('\n'),bankX+3,foot+14,split-bankX-6,7);
    image(doc,company?.signatureImage,split+12,foot+3,tableRight-split-24,32);
    text(company?.signatory ? `${company.signatory} � Authorised Signatory` : 'Authorised Signatory',split,top+166,tableRight-split,7,false,'center');
    doc.end();
  });
}
