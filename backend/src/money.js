const cents = (v) => Math.round((v + Number.EPSILON) * 100);
const money = (v) => cents(v) / 100;
export function calculateInvoice(lines, intraState, roundOff = true, oldBatteryLess = 0) {
    if (!lines.length)
        throw new Error('Add at least one invoice item.');
    const items = lines.map(line => {
        const q = Number(line.quantity), price = Number(line.unitPrice), discount = Number(line.discount || 0), rate = Number(line.gstRate);
        if (!line.description.trim() || ![q, price, discount, rate].every(Number.isFinite) || q <= 0 || price < 0 || discount < 0 || rate < 0 || rate > 100)
            throw new Error('Each item needs a description, positive quantity, valid price, discount, and GST rate (0–100%).');
        const gross = cents(q * price), disc = cents(discount), taxable = Math.max(0, gross - disc);
        if (disc > gross)
            throw new Error('An item discount cannot exceed its line value.');
        const tax = Math.round(taxable * rate / 100), cgst = intraState ? Math.floor(tax / 2) : 0, sgst = intraState ? tax - cgst : 0, igst = intraState ? 0 : tax;
        return { description: line.description.trim(), hsnSac: line.hsnSac || null, quantity: q, unitPrice: money(price), discount: money(disc / 100), taxableAmount: money(taxable / 100), gstRate: rate, cgstAmount: money(cgst / 100), sgstAmount: money(sgst / 100), igstAmount: money(igst / 100), lineTotal: money((taxable + tax) / 100) };
    });
    const taxable = items.reduce((a, x) => a + cents(x.taxableAmount), 0), discount = items.reduce((a, x) => a + cents(x.discount), 0), cgst = items.reduce((a, x) => a + cents(x.cgstAmount), 0), sgst = items.reduce((a, x) => a + cents(x.sgstAmount), 0), igst = items.reduce((a, x) => a + cents(x.igstAmount), 0), grossTotal = taxable + cgst + sgst + igst;
    const battery = Number(oldBatteryLess);
    if (!Number.isFinite(battery) || battery < 0 || cents(battery) > grossTotal) throw new Error('Old battery deduction must be between zero and the total including GST.');
    const exact = grossTotal - cents(battery), payable = roundOff ? Math.round(exact / 100) * 100 : exact;
    return { items, taxableSubtotal: money(taxable / 100), discountAmount: money(discount / 100), cgstAmount: money(cgst / 100), sgstAmount: money(sgst / 100), igstAmount: money(igst / 100), roundOff: money((payable - exact) / 100), grandTotal: money(payable / 100) };
}
const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
function underThousand(n) { const h = Math.floor(n / 100), r = n % 100; return [h ? ones[h] + ' Hundred' : '', r < 20 ? ones[r] : [tens[Math.floor(r / 10)], ones[r % 10]].filter(Boolean).join(' ')].filter(Boolean).join(' '); }
export function amountInWords(amount) { let paise = Math.round(amount * 100), rupees = Math.floor(paise / 100); paise %= 100; if (rupees === 0 && paise === 0)
    return 'Zero Rupees Only'; const groups = [[Math.floor(rupees / 10000000), 'Crore'], [Math.floor(rupees / 100000) % 100, 'Lakh'], [Math.floor(rupees / 1000) % 100, 'Thousand'], [rupees % 1000, '']]; const text = groups.filter(([n]) => n > 0).map(([n, u]) => underThousand(n) + (u ? ' ' + u : '')).join(' '); return `${text}${text ? ' Rupees' : ''}${paise ? ' and ' + underThousand(paise) + ' Paise' : ''} Only`; }
