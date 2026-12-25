import { MonthlyCaShare } from './MonthlyCaShare';
import { BillNumberPicker } from './BillNumberPicker';

import { ProductSearch, PaymentUpdate } from './BillingTools';

import { useEffect, useMemo, useState } from 'react'; import { LayoutDashboard, FilePlus2, Files, LogOut, Search, Plus, Trash2, Download, Printer, Menu, X, RefreshCw, Eye, EyeOff, Settings } from 'lucide-react';


const API_BASE_URL = (
  import.meta.env.VITE_API_URL || ''
).replace(/\/+$/, '');

const api = async (path: string, init: RequestInit = {}) => {
  const headers = new Headers(init.headers);

  if (!(init.body instanceof FormData)) {
    if (!headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
  }

  const url = `${API_BASE_URL}${path}`;

  const r = await fetch(url, {
    ...init,
    credentials: 'include',
    headers
  });

  if (!r.ok) {
    const j = await r.json().catch(() => ({}));
    throw new Error(j.error || `Request failed (${r.status})`);
  }

  if (r.status === 204) return null;

  return r.json();
};

const today = new Date(), date = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`, fyStart = today.getMonth() >= 3 ? today.getFullYear() : today.getFullYear() - 1; const fy = `${String(fyStart).slice(-2)}-${String(fyStart + 1).slice(-2)}`;

type Item = { description: string; hsnSac: string; quantity: number; unitPrice: number; discount: number; gstRate: number }; type Invoice = { id: string; invoiceNumber: string | null; invoiceDate: string; buyerName: string; buyerGstin: string; customerPhone?: string | null; documentStatus: string; paymentStatus: string; taxableSubtotal: string; grandTotal: string; cgstAmount: string; sgstAmount: string; igstAmount: string; documents?: { id: string }[]; hasPdf?: boolean; legacyPdf?: boolean; pdfStatus?: string };

export default function App() {

  const [selectedPdfs, setSelectedPdfs] = useState<string[]>([]);

  const [paymentInvoice, setPaymentInvoice] = useState('');


  const [editingInvoice, setEditingInvoice] = useState(''), [transactionDate, setTransactionDate] = useState(date), [supplyDate, setSupplyDate] = useState(''), [paymentMethod, setPaymentMethod] = useState('Cash');

  const [showPassword, setShowPassword] = useState(false);

  const [user, setUser] = useState<any>(null), [page, setPage] = useState('Dashboard'), [menu, setMenu] = useState(false), [error, setError] = useState(''), [notice, setNotice] = useState(''); const [login, setLogin] = useState({ login: '', password: '' }); const [query, setQuery] = useState(''), [invoices, setInvoices] = useState<Invoice[]>([]), [dashboard, setDashboard] = useState<any>(null), [loading, setLoading] = useState(false), [filters, setFilters] = useState({ from: '', to: '', status: '', gstin: '', paymentMethod: '', financialYear: '' }), [historyQuery, setHistoryQuery] = useState(''), [history, setHistory] = useState<{ rows: Invoice[]; total: number; page: number; pages: number }>({ rows: [], total: 0, page: 1, pages: 1 }), [historyError, setHistoryError] = useState(''), [busyInvoice, setBusyInvoice] = useState(''), [savingDraft, setSavingDraft] = useState(false); const [buyer, setBuyer] = useState({ buyerName: '', buyerGstin: '', billingAddress: '', shippingAddress: '', buyerState: '', buyerStateCode: '', placeOfSupply: '', paymentTerms: '30 days', vehicleNumber: '', gstMode: 'CGST_SGST' as 'CGST_SGST' | 'IGST' }); const [batteryEnabled, setBatteryEnabled] = useState(false), [batteryLess, setBatteryLess] = useState(''); const [items, setItems] = useState<Item[]>([{ description: '', hsnSac: '', quantity: 1, unitPrice: 0, discount: 0, gstRate: 18 }]);

  const request = async (fn: () => Promise<any>) => { setError(''); try { return await fn() } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.'); return null } };

  const [defaultTerms, setDefaultTerms] = useState('30 days');

  useEffect(() => { if (user) api('/api/company/defaults').then(x => { setDefaultTerms(x.paymentTerms); setBuyer(previous => ({ ...previous, paymentTerms: x.paymentTerms })); }).catch(() => { }); }, [user]);

  useEffect(() => { api('/api/auth/me').then(x => setUser(x.user)).catch(() => { }); }, []);

  async function refresh() { setLoading(true); try { if (page === 'Dashboard') setDashboard({ ...await api('/api/dashboard'), billing: await api('/api/billing/summary') }); if (page === 'All Invoices' || page === 'Dashboard') { const p = new URLSearchParams({ q: query, ...filters }); setInvoices((await api('/api/invoices?' + p)).rows); } } catch (e) { setError((e as Error).message) } finally { setLoading(false) } }

  useEffect(() => { if (user) { refresh(); if (page === 'Invoice History' && user.role === 'ADMIN') loadHistory(1); } }, [user, page]);

  const totals = useMemo(() => items.reduce((s, i) => { const taxable = Math.max(0, Number(i.quantity || 0) * Number(i.unitPrice || 0) - Number(i.discount || 0)), tax = taxable * Number(i.gstRate || 0) / 100; return { taxable: s.taxable + taxable, tax: s.tax + tax, total: s.total + taxable + tax }; }, { taxable: 0, tax: 0, total: 0 }), [items]);

  const deduction = batteryEnabled ? Number(batteryLess || 0) : 0;

  async function signIn(e: React.FormEvent) { e.preventDefault(); const x = await request(() => api('/api/auth/login', { method: 'POST', body: JSON.stringify(login) })); if (x) { setUser(x.user); setNotice(`Welcome, ${x.user.username}`); } }

  async function signOut() { await api('/api/auth/logout', { method: 'POST' }).catch(() => { }); setUser(null); }

  async function loadHistory(nextPage = 1) { setLoading(true); setHistoryError(''); try { const q = new URLSearchParams({ q: historyQuery, page: String(nextPage), pageSize: '20' }); setHistory(await api('/api/admin/invoices?' + q)); } catch (e) { setHistoryError((e as Error).message); } finally { setLoading(false); } }

  const [pdfAction, setPdfAction] = useState<'download' | 'share' | null>(null);

  const [whatsappReady, setWhatsappReady] = useState(false);

  async function draftPdf(action: 'download' | 'share') {

    if (pdfAction) return;

    setPdfAction(action); setError(''); setNotice('');

    try {

      const response = await fetch('/api/invoices/preview', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...buyer, shippingAddress: buyer.shippingAddress || buyer.billingAddress, oldBatteryLess: deduction, invoiceDate: date, financialYear: fy, items, transactionDate, supplyDate: supplyDate || null, paymentMethod }) });

      if (!response.ok) { const data = await response.json().catch(() => ({})); throw Error(data.error || 'Unable to generate PDF.'); }

      const blob = await response.blob();

      const file = new File([blob], 'Dinesh-Motors-Draft.pdf', { type: 'application/pdf' });

      if (action === 'share' && navigator.canShare?.({ files: [file] })) {

        try { await navigator.share({ files: [file], title: 'Dinesh Motors draft invoice' }); return; }

        catch (error) { if (error instanceof Error && error.name === 'AbortError') return; }

      }

      const url = URL.createObjectURL(blob), link = document.createElement('a');

      link.href = url; link.download = file.name; document.body.appendChild(link); link.click(); link.remove();

      window.setTimeout(() => URL.revokeObjectURL(url), 60000);

      if (action === 'share') {

        setNotice('PDF downloaded. In WhatsApp, attach the downloaded PDF to your chat.');

        setWhatsappReady(true);

      } else setNotice('Draft PDF downloaded.');

    } catch (error) { setError(error instanceof Error ? error.message : 'Could not generate the PDF.'); }

    finally { setPdfAction(null); }

  }

  async function saveDraft(e: React.FormEvent) { e.preventDefault(); if (savingDraft) return; setSavingDraft(true); const x = await request(() => api(editingInvoice ? `/api/invoices/${editingInvoice}` : '/api/invoices/create', { method: editingInvoice ? 'PUT' : 'POST', body: JSON.stringify({ ...buyer, shippingAddress: buyer.shippingAddress || buyer.billingAddress, oldBatteryLess: deduction, invoiceDate: date, financialYear: fy, items, transactionDate, supplyDate: supplyDate || null, paymentMethod }) })); setSavingDraft(false); if (x) { setEditingInvoice(''); setTransactionDate(date); setSupplyDate(''); setPaymentMethod('Cash'); setNotice('Draft saved. Invoice number is assigned when you finalize.'); setBuyer({ buyerName: '', buyerGstin: '', billingAddress: '', shippingAddress: '', buyerState: '', buyerStateCode: '', placeOfSupply: '', paymentTerms: defaultTerms, vehicleNumber: '', gstMode: 'CGST_SGST' }); setBatteryEnabled(false); setBatteryLess(''); setItems([{ description: '', hsnSac: '', quantity: 1, unitPrice: 0, discount: 0, gstRate: 18 }]); setPage('All Invoices'); } }

  async function finalize(id: string, retryPdf = false) { if (busyInvoice || !confirm(retryPdf ? 'Retry PDF generation for this finalized invoice?' : 'Finalize this invoice? Its number and commercial details will be locked.')) return; setBusyInvoice(id); const x = await request(() => api(`/api/invoices/${id}/${retryPdf ? 'retry-upload' : 'finalize'}`, { method: 'POST' })); setBusyInvoice(''); if (x) { setNotice(retryPdf ? `PDF saved for ${x.invoiceNumber}` : `Finalized as ${x.invoiceNumber}`); refresh(); } }

  async function pdf(id: string, mode: 'view' | 'download' = 'download') { const endpoint = mode === 'view' ? `/api/admin/invoices/${id}/view` : `/api/admin/invoices/${id}/download`; const x = await request(() => api(endpoint)); if (x) window.open(x.url, '_blank', 'noopener,noreferrer'); }

  async function bulkDownload() {

    try {
      const r = await fetch('/api/invoices/bulk-pdf', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ids: selectedPdfs }) });

      if (!r.ok) throw Error((await r.json()).error || 'Download failed.');

      const url = URL.createObjectURL(await r.blob()), a = document.createElement('a'); a.href = url; a.download = 'Dinesh-Motors-Invoices.zip'; a.click(); window.setTimeout(() => URL.revokeObjectURL(url), 60000); setSelectedPdfs([]);

    } catch (e) { setError((e as Error).message); }

  }

  async function removePdf(id: string) { if (busyInvoice || !confirm('Delete this PDF from Cloudinary and remove its document record?')) return; setBusyInvoice(id); const x = await request(() => api(`/api/admin/invoices/${id}/pdf`, { method: 'DELETE' })); setBusyInvoice(''); if (x) { setNotice(x.alreadyMissing ? 'Missing Cloudinary file and its database record were removed.' : 'PDF deleted from Cloudinary.'); await loadHistory(history.page); } }

  if (!user) return <main className="login-page"><form className="login-card" onSubmit={signIn}><div className="brand-mark">DM</div><p className="eyebrow">DINESH MOTORS</p><h1>Welcome back</h1><p className="muted">Sign in to manage tax invoices.</p>{error && <div className="alert">{error}</div>}<label>Email or username<input required autoComplete="username" value={login.login} onChange={e => setLogin({ ...login, login: e.target.value })} /></label><label>Password<span className="password-field"><input required type={showPassword ? "text" : "password"} autoComplete="current-password" value={login.password} onChange={e => setLogin({ ...login, password: e.target.value })} /><button type="button" className="password-toggle" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <EyeOff size={18} /> : <Eye size={18} />}</button></span></label><button className="primary full">Sign in</button><small>Users are created by your administrator.</small></form></main>;

  const links = [['Dashboard', LayoutDashboard], ['Create Invoice', FilePlus2], ['All Invoices', Files], ['Invoice History', Files], ['Monthly CA Share', Files], ['Company Settings', Settings]] as const;

  return <div className="shell"><aside className={menu ? 'sidebar open' : 'sidebar'}><div className="brand"><div className="brand-mark small">DM</div><div><b>Dinesh Motors</b><small>INVOICE MANAGEMENT</small></div><button className="icon mobile-close" onClick={() => setMenu(false)}><X /></button></div><div className="nav-label">WORKSPACE</div>{links.filter(([name]) => !['Invoice History', 'Monthly CA Share', 'Company Settings'].includes(name) || user.role === 'ADMIN').map(([name, Icon]) => <button key={name} className={`nav-item ${page === name ? 'active' : ''}`} onClick={() => { setPage(name); setMenu(false) }}><Icon size={18} /><span>{name}</span>{name === 'All Invoices' && <span className="nav-count">{dashboard?.total ?? ''}</span>}</button>)}<div className="side-bottom"><div className="user-badge"><div className="avatar">{user.username.slice(0, 1).toUpperCase()}</div><div><b>{user.username}</b><small>{user.role.replace('_', ' ')}</small></div><button title="Sign out" className="icon logout" onClick={signOut}><LogOut size={17} /></button></div></div></aside><main className="main"><header className="topbar"><button className="icon mobile-menu" onClick={() => setMenu(true)}><Menu /></button><div className="crumb">Workspace <span>/</span> <b>{page}</b></div><div className="top-actions"><span className="live"><i /> Online</span><div className="avatar">{user.username.slice(0, 1).toUpperCase()}</div></div></header><div className="content">{paymentInvoice && <div className="modal-backdrop"><PaymentUpdate id={paymentInvoice} onSaved={() => { setPaymentInvoice(''); setNotice('Payment updated.'); refresh(); }} /><button className="secondary" onClick={() => setPaymentInvoice('')}>Close</button></div>}{notice && <div className="success">{notice}<button onClick={() => setNotice('')}>×</button></div>}{error && <div className="alert">{error}<button onClick={() => setError('')}>×</button></div>}

    {page === 'Dashboard' && <><div className="page-head"><div><p className="eyebrow">OVERVIEW</p><h1>Good {new Date().getHours() < 12 ? 'morning' : new Date().getHours() < 18 ? 'afternoon' : 'evening'}</h1><p className="muted">Here’s what’s happening with your invoices.</p></div><button className="primary" onClick={() => { setEditingInvoice(''); setPage('Create Invoice'); }}><Plus size={17} /> Create invoice</button></div><div className="stats"><Stat label="Cancelled invoices" value={dashboard?.billing?.cancelled ?? '—'} hint="Retained records" /><Stat label="Pending payments" value={dashboard?.billing?.pending ?? '—'} hint="Issued invoices" /><Stat label="Total sales" value={money(dashboard?.billing?.totalSales)} hint="Issued invoices" /><Stat label="Cash sales" value={money(...(dashboard?.billing?.methods || []).filter((m: any) => m.paymentMethod === 'Cash').map((m: any) => m._sum.grandTotal))} hint="Issued invoices" /><Stat label="Online sales" value={money(...(dashboard?.billing?.methods || []).filter((m: any) => ['UPI', 'Card', 'Bank transfer'].includes(m.paymentMethod)).map((m: any) => m._sum.grandTotal))} hint="Issued invoices" /><Stat label="All invoices" value={dashboard?.total ?? '—'} hint="Finalized documents" /><Stat label="This month" value={dashboard?.monthly ?? '—'} hint="Invoices issued" /><Stat label="Taxable sales" value={money(dashboard?.totals?._sum?.taxableSubtotal)} hint="This month" /><Stat label="GST collected" value={money(dashboard?.totals?._sum?.cgstAmount, dashboard?.totals?._sum?.sgstAmount, dashboard?.totals?._sum?.igstAmount)} hint="This month" /></div><section className="panel"><div className="panel-head"><div><h2>Recent invoices</h2><p className="muted">Latest activity from your office</p></div><button className="text-button" onClick={() => setPage('All Invoices')}>View all invoices →</button></div><InvoiceTable rows={invoices.slice(0, 6)} pdf={pdf} finalize={finalize} role={user.role} busyInvoice={busyInvoice} payment={setPaymentInvoice} /></section><div className="quick-grid">{[['Create Invoice', 'New tax invoice', '＋'], ['Customers', 'Manage buyer records', '♙'], ['Products', 'Manage catalogue', '▦'], ['Company Settings', 'Business details & bank', '⚙']].map(([t, s, i]) => <button className="quick" key={t} onClick={() => setPage(t)}><span>{i}</span><div><b>{t}</b><small>{s}</small></div><span className="arrow">↗</span></button>)}</div></>}

    {page === 'All Invoices' && <><div className="page-head"><div><p className="eyebrow">RECORDS</p><h1>All invoices</h1><p className="muted">Search and manage your issued invoices and drafts.</p></div><button className="primary" onClick={() => { setEditingInvoice(''); setPage('Create Invoice'); }}><Plus size={17} /> Create invoice</button></div><section className="panel filter-panel"><div className="searchbox"><Search size={17} /><input placeholder="Invoice, customer, GSTIN, HSN or product" value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && refresh()} /></div><div className="filters"><label>From<input type="date" value={filters.from} onChange={e => setFilters({ ...filters, from: e.target.value })} /></label><label>To<input type="date" value={filters.to} onChange={e => setFilters({ ...filters, to: e.target.value })} /></label><label>GSTIN<input placeholder="Partial GSTIN" value={filters.gstin} onChange={e => setFilters({ ...filters, gstin: e.target.value })} /></label><label>Status<select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })}><option value="">All statuses</option><option>DRAFT</option><option>FINALIZED</option><option>CANCELLED</option></select></label><label>Payment mode<select value={filters.paymentMethod} onChange={e => setFilters({ ...filters, paymentMethod: e.target.value })}><option value="">All methods</option>{['Cash', 'UPI', 'Card', 'Bank transfer', 'Credit', 'Mixed payment'].map(x => <option key={x}>{x}</option>)}</select></label><label>Financial year<input placeholder="26-27" value={filters.financialYear} onChange={e => setFilters({ ...filters, financialYear: e.target.value })} /></label><button className="secondary" onClick={refresh}>Apply filters</button><button className="icon" title="Reset filters" onClick={() => { setQuery(''); setFilters({ from: '', to: '', status: '', gstin: '', paymentMethod: '', financialYear: '' }); setTimeout(refresh, 0) }}><RefreshCw size={16} /></button><a className="secondary link-button" href="/api/invoices/export.csv">Export CSV</a></div></section><section className="panel"><div className="panel-head"><div><h2>Invoice register</h2><p className="muted">{invoices.length} invoices on this page</p></div><button className="icon" onClick={refresh} title="Refresh"><RefreshCw size={16} /></button></div>{loading ? <p className="empty">Loading invoices…</p> : <InvoiceTable rows={invoices} pdf={pdf} finalize={finalize} role={user.role} busyInvoice={busyInvoice} payment={setPaymentInvoice} />}</section></>}

    {page === 'Invoice History' && user.role === 'ADMIN' && <><div className="page-head"><div><p className="eyebrow">ARCHIVE</p><h1>Invoice history</h1><p className="muted">Previously saved PDFs in authenticated Cloudinary storage.</p></div><button className="icon" onClick={() => loadHistory(history.page)} title="Refresh history"><RefreshCw size={16} /></button></div><section className="panel filter-panel"><div className="searchbox"><Search size={17} /><input placeholder="Search invoice number, customer, GSTIN or phone" value={historyQuery} onChange={e => setHistoryQuery(e.target.value)} onKeyDown={e => e.key === 'Enter' && loadHistory(1)} /><button className="secondary" onClick={() => loadHistory(1)}>Search</button></div></section><section className="panel"><div className="panel-head"><div><h2>Saved invoices</h2><p className="muted">{history.total} finalized invoices</p><button className="secondary" disabled={!selectedPdfs.length} onClick={bulkDownload}>Download selected PDFs ({selectedPdfs.length})</button></div></div>{historyError && <div className="alert history-alert">{historyError}</div>}{loading ? <p className="empty">Loading invoice history…</p> : <div className="table-wrap"><table><thead><tr><th>INVOICE NO.</th><th>CUSTOMER</th><th>PHONE</th><th>DATE</th><th>GSTIN</th><th>TOTAL</th><th>ACTION</th></tr></thead><tbody>{history.rows.length ? history.rows.map(row => <tr key={row.id}><td>{row.hasPdf && <input type="checkbox" aria-label={'Select ' + row.invoiceNumber} checked={selectedPdfs.includes(row.id)} disabled={selectedPdfs.length >= 20 && !selectedPdfs.includes(row.id)} onChange={e => setSelectedPdfs(old => e.target.checked ? [...old, row.id] : old.filter(id => id !== row.id))} />} <b className="invoice-no">{row.invoiceNumber}</b></td><td>{row.buyerName}</td><td>{row.customerPhone || '—'}</td><td>{new Date(row.invoiceDate).toLocaleDateString('en-IN')}</td><td>{row.buyerGstin || '—'}</td><td><b>{money(row.grandTotal)}</b></td><td>{row.hasPdf ? <div className="row-actions"><button className="secondary download-button" disabled={busyInvoice === row.id} onClick={() => pdf(row.id, "view")}>View</button><button className="secondary download-button" disabled={busyInvoice === row.id} onClick={() => pdf(row.id)}><Download size={15} /> Download</button><button className="icon danger" disabled={busyInvoice === row.id} title="Delete PDF" onClick={() => removePdf(row.id)}><Trash2 size={15} /></button></div> : <span className="muted">PDF unavailable</span>}</td></tr>) : <tr><td colSpan={7} className="empty">{historyQuery ? 'No saved invoices match this search.' : 'No saved invoices yet.'}</td></tr>}</tbody></table></div>}{history.pages > 1 && <div className="history-pagination"><span>Page {history.page} of {history.pages}</span><div><button className="secondary" disabled={history.page <= 1 || loading} onClick={() => loadHistory(history.page - 1)}>‹ Previous</button><button className="secondary" disabled={history.page >= history.pages || loading} onClick={() => loadHistory(history.page + 1)}>Next ›</button></div></div>}</section></>}



    {page === 'Monthly CA Share' && user.role === 'ADMIN' && <MonthlyCaShare />}
    {page === 'Company Settings' && user.role === 'ADMIN' && <CompanySettingsPage />}

    {page === 'Create Invoice' && <><div className="page-head"><div><p className="eyebrow">BILLING</p><h1>Create invoice</h1><p className="muted">Create a draft. The invoice number is assigned securely on finalization.</p></div><span className="draft-pill">DRAFT · {fy}</span></div><form onSubmit={saveDraft}><BillNumberPicker transactionDate={transactionDate} onDateChange={setTransactionDate} /><section className="panel form-panel"><h2>Buyer details</h2><div className="form-grid"><Field label="Supply / service date"><input type="date" value={supplyDate} onChange={e => setSupplyDate(e.target.value)} /></Field><Field label="Payment mode"><select value={paymentMethod} onChange={e => setPaymentMethod(e.target.value)}>{['Cash', 'UPI', 'Card', 'Bank transfer', 'Credit', 'Mixed payment'].map(x => <option key={x}>{x}</option>)}</select></Field><Field label="Buyer / consignee name" required><input required value={buyer.buyerName} onChange={e => setBuyer({ ...buyer, buyerName: e.target.value })} /></Field><Field label="Buyer GSTIN"><input value={buyer.buyerGstin} onChange={e => setBuyer({ ...buyer, buyerGstin: e.target.value.toUpperCase() })} /></Field><Field label="Billing address"><textarea value={buyer.billingAddress} onChange={e => setBuyer({ ...buyer, billingAddress: e.target.value })} /></Field><Field label="State"><input value={buyer.buyerState} onChange={e => setBuyer({ ...buyer, buyerState: e.target.value })} /></Field><Field label="State code"><input value={buyer.buyerStateCode} onChange={e => setBuyer({ ...buyer, buyerStateCode: e.target.value })} /></Field><Field label="Vehicle number"><input value={buyer.vehicleNumber} onChange={e => setBuyer({ ...buyer, vehicleNumber: e.target.value.toUpperCase() })} /></Field></div></section><section className="panel form-panel"><div className="panel-head"><div><h2>Items and GST</h2><p className="muted">Tax is calculated on the server when saved.</p></div><button type="button" className="secondary" onClick={() => setItems([...items, { description: '', hsnSac: '', quantity: 1, unitPrice: 0, discount: 0, gstRate: 18 }])}><Plus size={16} /> Add item</button></div><div className="form-grid"><Field label="GST type"><select value={buyer.gstMode} onChange={e => { setBuyer({ ...buyer, gstMode: e.target.value as 'CGST_SGST' | 'IGST' }); setItems(previous => previous.map(i => ({ ...i, gstRate: 18 }))); }}><option value="CGST_SGST">CGST 9% + SGST 9%</option><option value="IGST">IGST 18%</option></select></Field><Field label="Old battery less?"><select value={batteryEnabled ? 'yes' : 'no'} onChange={e => { setBatteryEnabled(e.target.value === 'yes'); setBatteryLess(''); }}><option value="no">No</option><option value="yes">Yes</option></select></Field>{batteryEnabled && <Field label="Old battery deduction (Rs.)" required><input type="number" min="0.01" step="0.01" required value={batteryLess} onChange={e => setBatteryLess(e.target.value)} /></Field>}</div><div className="form-grid"><label>Find a product or HSN/SAC<ProductSearch onSelect={p => { setItems(previous => { const item = { description: p.kind === 'product' ? p.description : p.name, hsnSac: p.hsnSac || p.code || '', quantity: 1, unitPrice: Number(p.unitPrice || 0), discount: 0, gstRate: p.gstRate == null ? -1 : Number(p.gstRate) }; return previous.length === 1 && !previous[0].description ? [item] : [...previous, item]; }); }} /></label></div><div className="item-head"><span>Description / HSN</span><span>Qty</span><span>Unit price</span><span>Discount</span><span>GST %</span><span /></div>{items.map((item, index) => <div className="item-row" key={index}><div className="item-desc"><ProductSearch onSelect={p => { setItems(previous => previous.map((row, i) => i === index ? { ...row, description: p.kind === 'product' ? p.description : p.name, hsnSac: p.hsnSac || p.code || '', unitPrice: p.kind === 'product' ? Number(p.unitPrice) : row.unitPrice, gstRate: p.gstRate == null ? -1 : Number(p.gstRate) } : row)); }} /><input required placeholder="Description of goods" value={item.description} onChange={e => changeItem(index, 'description', e.target.value, setItems, items)} /><input placeholder="HSN/SAC" value={item.hsnSac} onChange={e => changeItem(index, 'hsnSac', e.target.value, setItems, items)} /></div>{(['quantity', 'unitPrice', 'discount'] as const).map(k => <input key={k} type="number" min="0" step={k === 'quantity' ? '0.001' : '0.01'} required value={item[k]} onChange={e => changeItem(index, k, Number(e.target.value), setItems, items)} />)}<input aria-label="GST percentage" value={item.gstRate} onChange={e => changeItem(index, 'gstRate', Number(e.target.value), setItems, items)} type="number" min="0" max="100" required /><button type="button" className="icon danger" title="Remove item" disabled={items.length === 1} onClick={() => setItems(items.filter((_, i) => i !== index))}><Trash2 size={16} /></button></div>)}<div className="total-box"><div>Taxable value <b>{rupees(totals.taxable)}</b></div><div>Estimated GST <b>{rupees(totals.tax)}</b></div><div>Old battery less <b>{rupees(deduction)}</b></div><div className="grand">Estimated total <b>{rupees(Math.round(totals.total - deduction))}</b></div><small>The battery deduction is subtracted after GST. Final amounts are calculated on the server.</small></div></section><div className="form-actions">{whatsappReady && <a className="secondary link-button" href="https://wa.me/?text=Dinesh%20Motors%20draft%20invoice" target="_blank" rel="noopener noreferrer">Open WhatsApp</a>}<button type="button" className="secondary" onClick={() => setPage('All Invoices')}>Cancel</button><button type="button" className="secondary" disabled={!!pdfAction || savingDraft} onClick={() => draftPdf('download')}>{pdfAction === 'download' ? 'Generating…' : 'Download PDF'}</button><button type="button" className="secondary" disabled={!!pdfAction || savingDraft} onClick={() => draftPdf('share')}>{pdfAction === 'share' ? 'Preparing…' : 'Share to WhatsApp'}</button><button className="primary" disabled={savingDraft}>{savingDraft ? 'Saving draft…' : 'Save draft'}</button></div></form></>}

  </div></main></div>;

}

function Stat({ label, value, hint }: { label: string; value: string | number; hint: string }) { return <div className="stat"><span>{label}</span><strong>{value}</strong><small>{hint}</small></div> }

function Field({ label, required, children }: { label: string; required?: boolean; children: any }) { return <label className="field">{label}{required && <em> *</em>}{children}</label> }

function money(...v: any[]) { const n = v.reduce((a, x) => a + Number(x || 0), 0); return n ? '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : '₹0.00' } function rupees(n: number) { return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) }

function changeItem(index: number, key: keyof Item, value: any, set: (x: Item[]) => void, items: Item[]) { set(items.map((r, i) => i === index ? { ...r, [key]: value } : r)); }

function InvoiceTable({ rows, pdf, finalize, role, busyInvoice, payment }: { rows: Invoice[]; pdf: (id: string) => void; finalize: (id: string, retryPdf?: boolean) => void; role: string; busyInvoice: string; payment: (id: string) => void }) { return <div className="table-wrap"><table><thead><tr><th>INVOICE NO.</th><th>DATE</th><th>CUSTOMER</th><th>GSTIN</th><th>STATUS</th><th>TAXABLE</th><th>GRAND TOTAL</th><th>ACTIONS</th></tr></thead><tbody>{rows.length ? rows.map(row => <tr key={row.id}><td><b className="invoice-no">{row.invoiceNumber || 'Pending number'}</b></td><td>{new Date(row.invoiceDate).toLocaleDateString('en-IN')}</td><td>{row.buyerName}</td><td>{row.buyerGstin || '—'}</td><td><span className={`status ${row.documentStatus.toLowerCase()}`}>{row.documentStatus}</span></td><td>{money(row.taxableSubtotal)}</td><td><b>{money(row.grandTotal)}</b></td><td><div className="row-actions">{row.documentStatus === 'DRAFT' ? role === 'ADMIN' ? <button className="text-button" disabled={!!busyInvoice} onClick={() => finalize(row.id)}>{busyInvoice === row.id ? 'Finalizing…' : 'Finalize'}</button> : <span className="muted">Admin finalizes</span> : row.documentStatus === 'FINALIZED' && !row.hasPdf && !row.documents?.length ? role === 'ADMIN' ? <button className="text-button" disabled={!!busyInvoice} onClick={() => finalize(row.id, true)}>{busyInvoice === row.id ? 'Saving PDF…' : 'Retry PDF'}</button> : <span className="muted">PDF pending</span> : role === 'ADMIN' ? <><button className="text-button" onClick={() => payment(row.id)}>Payment</button><button className="icon" title="Download PDF" onClick={() => pdf(row.id)}><Download size={16} /></button><button className="icon" title="Print PDF" onClick={() => pdf(row.id)}><Printer size={16} /></button></> : <span className="muted">PDF saved</span>}</div></td></tr>) : <tr><td colSpan={8} className="empty">No invoices match. Create an invoice or adjust your search.</td></tr>}</tbody></table></div> }





const companyFields = [

  ['name', 'Company name'], ['address', 'Street address'], ['city', 'City'], ['state', 'State'], ['pinCode', 'PIN code'],

  ['phone', 'Phone'], ['email', 'Email'], ['website', 'Website'], ['gstin', 'GSTIN'], ['stateCode', 'State code'],

  ['bankName', 'Bank name'], ['accountNumber', 'Account number'], ['branch', 'Bank branch'], ['ifsc', 'IFSC code'],

  ['signatory', 'Signatory name'], ['invoicePrefix', 'Invoice prefix'], ['paymentTerms', 'Default payment terms'], ['terms', 'Remarks / terms']

] as const;

function CompanySettingsPage() {

  const [form, setForm] = useState<Record<string, any>>({ name: 'Dinesh Motors' });

  const [loading, setLoading] = useState(true), [saving, setSaving] = useState(false), [message, setMessage] = useState(''), [error, setError] = useState('');

  useEffect(() => { api('/api/company').then(x => { if (x.company) setForm(Object.fromEntries([...companyFields.map(([key]) => [key, x.company[key] ?? '']), ['logoImage', x.company.logoImage], ['signatureImage', x.company.signatureImage], ['roundOff', x.company.roundOff]])); }).catch(e => setError(e.message)).finally(() => setLoading(false)); }, []);

  function change(key: string, value: any) { setForm(previous => ({ ...previous, [key]: value })); }

  function readImage(key: string, file?: File) {

    if (!file) return;

    if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 500 * 1024) { setError('Choose a PNG or JPEG under 500 KB.'); return; }

    const reader = new FileReader(); reader.onload = () => { change(key, String(reader.result)); setError(''); }; reader.onerror = () => setError('Could not read image.'); reader.readAsDataURL(file);

  }

  async function save(e: React.FormEvent) {
    e.preventDefault(); if (saving) return; setSaving(true); setError(''); setMessage('');

    try { await api('/api/company', { method: 'PUT', body: JSON.stringify(form) }); setMessage('Company settings saved. New PDFs will use these details.'); } catch (e) { setError((e as Error).message); } finally { setSaving(false); }
  }

  return <><div className="page-head"><div><p className="eyebrow">SETTINGS</p><h1>Company settings</h1><p className="muted">Reusable supplier details for invoice PDFs.</p></div></div>

    {loading ? <p className="empty">Loading settings…</p> : <form onSubmit={save}>

      {error && <div className="alert">{error}</div>}{message && <div className="success">{message}</div>}

      <section className="panel form-panel"><h2>Company and bank details</h2><div className="form-grid">{companyFields.map(([key, label]) => <Field key={key} label={label} required={key === 'name'}><input required={key === 'name'} value={form[key] ?? ''} onChange={e => change(key, e.target.value)} /></Field>)}</div></section>

      <section className="panel form-panel"><h2>Logo and signature</h2><p className="muted">PNG or JPEG, up to 500 KB each.</p><div className="form-grid">{[['logoImage', 'Company logo'], ['signatureImage', 'Authorised signature']].map(([key, label]) => <div key={key}><Field label={label}><input type="file" accept="image/png,image/jpeg" onChange={e => readImage(key, e.target.files?.[0])} /></Field>{form[key] && <><img className="company-image-preview" src={form[key]} alt={label} /><button type="button" className="secondary" onClick={() => change(key, null)}>Remove image</button></>}</div>)}</div></section>

      <div className="form-actions"><button className="primary" disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</button></div>

    </form>}</>;

}

