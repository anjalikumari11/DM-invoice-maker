import { useState } from 'react';

function currentMonth() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit'
  }).formatToParts(new Date()).map(p => [p.type, p.value]));
  return parts.year + '-' + parts.month;
}
function phoneNumber(value: string) {
  const digits = value.replace(/\D/g, '');
  if (digits.length === 10) return '91' + digits;
  return /^[1-9]\d{10,14}$/.test(digits) ? digits : '';
}
export function MonthlyCaShare() {
  const [month, setMonth] = useState(currentMonth);
  const [phone, setPhone] = useState('');
  const [summary, setSummary] = useState<{ count: number; available: number; missing: {id:string; number:string}[] } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  async function load() {
    setBusy(true); setError(''); setMessage(''); setSummary(null);
    try {
      const r = await fetch('/api/invoices/monthly-summary?month=' + encodeURIComponent(month), { credentials: 'include' });
      const data = await r.json();
      if (!r.ok) throw Error(data.error || 'Unable to load invoices.');
      setSummary(data);
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function share() {
    const number = phoneNumber(phone);
    if (!number) { setError('Enter a valid WhatsApp number with country code, or a 10-digit Indian number.'); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const r = await fetch('/api/invoices/monthly-pdfs?month=' + encodeURIComponent(month), { credentials: 'include' });
      if (!r.ok) { const data = await r.json(); throw Error(data.error || 'Unable to export PDFs.'); }
      const url = URL.createObjectURL(await r.blob());
      const link = document.createElement('a');
      link.href = url; link.download = 'Dinesh-Motors-' + month + '.zip'; link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      setMessage('ZIP downloaded. Attach it in the WhatsApp chat opened below.');
      const text = 'Dinesh Motors monthly invoices for ' + month;
      const chat = document.createElement('a');
      chat.href = 'https://wa.me/' + number + '?text=' + encodeURIComponent(text);
      chat.target = '_blank'; chat.rel = 'noopener noreferrer';
      chat.click();
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  async function saveMissing() {
    if (!summary?.missing.length || busy) return;
    setBusy(true); setError(''); setMessage('');
    const failures: string[] = [];
    for (const invoice of summary.missing) {
      try {
        const r = await fetch('/api/invoices/' + encodeURIComponent(invoice.id) + '/retry-upload', {
          method: 'POST', credentials: 'include'
        });
        if (!r.ok) { const data = await r.json(); failures.push(invoice.number + ': ' + (data.error || 'Upload failed')); }
      } catch { failures.push(invoice.number + ': Network error'); }
    }
    try {
      const r = await fetch('/api/invoices/monthly-summary?month=' + encodeURIComponent(month), { credentials: 'include' });
      if (!r.ok) throw Error('Could not refresh invoice status.');
      setSummary(await r.json());
      if (failures.length) setError(failures.join(' · '));
      else setMessage('Missing PDFs saved. You can now download the monthly ZIP.');
    } catch (e) { setError((e as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    <div className="page-head"><div><p className="eyebrow">SHARING</p><h1>Monthly CA Share</h1>
      <p className="muted">Download monthly invoice PDFs and open your CA’s WhatsApp chat.</p></div></div>
    <section className="panel form-panel">
      <div className="form-grid">
        <label className="field">Invoice month<input type="month" value={month} max={currentMonth()}
          onChange={e => { setMonth(e.target.value); setSummary(null); setMessage(''); setError(''); }} /></label>
        <label className="field">CA WhatsApp number<input type="tel" value={phone} placeholder="+91 9876543210"
          onChange={e => { setPhone(e.target.value); setError(''); }} /></label>
      </div>
      <div className="row-actions"><button className="secondary" disabled={busy || !month} onClick={() => void load()}>Find invoices</button></div>
      {summary && <div><p>{summary.count} issued invoices · {summary.available} saved PDFs</p>
        {summary.missing.length > 0 && <div><p role="alert">Missing PDFs: {summary.missing.map(i=>i.number).join(', ')}. Save them to Cloudinary before sharing.</p>
          <button className="secondary" disabled={busy} onClick={() => void saveMissing()}>{busy ? 'Saving PDFs…' : 'Save missing PDFs'}</button></div>}
        <button className="primary" disabled={busy || !summary.count || !!summary.missing.length} onClick={() => void share()}>
          {busy ? 'Preparing…' : 'Download ZIP & open WhatsApp'}</button></div>}
      {error && <div className="alert" role="alert">{error}</div>}
      {message && <div className="success" role="status">{message}</div>}
      <p className="muted">Attach the downloaded ZIP and send it in WhatsApp. The app cannot send attachments automatically.</p>
    </section>
  </>;
}
