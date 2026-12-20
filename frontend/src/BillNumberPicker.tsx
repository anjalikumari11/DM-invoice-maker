import { useEffect, useState } from 'react';

type Props = { transactionDate: string; onDateChange: (day: string) => void };
export function BillNumberPicker({transactionDate, onDateChange}: Props) {
  const [number, setNumber] = useState('');
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setError(''); setNumber('');
    fetch('/api/invoices/current-number', { credentials: 'include', signal: controller.signal })
      .then(async r => { const data = await r.json(); if (!r.ok) throw Error(data.error || 'Unable to load bill number.'); return data; })
      .then(data => setNumber(data.currentNumber))
      .catch(e => { if (e.name !== 'AbortError') setError(e.message); });
    return () => controller.abort();
  }, [attempt]);
  return <section className="panel form-panel bill-picker">
    <div className="bill-current"><div><small>Current bill number</small><strong>{number || (error ? 'Unavailable' : 'Loading…')}</strong></div></div>
    {error && <p role="alert">{error} <button type="button" className="secondary" onClick={() => setAttempt(n => n + 1)}>Retry</button></p>}
    <label className="bill-date">Transaction date<input type="date" required value={transactionDate} onChange={e => onDateChange(e.target.value)} /></label>
  </section>;
}
