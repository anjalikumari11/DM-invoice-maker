import { useEffect, useState } from 'react';

const request = async (path:string, method='GET', body?:unknown) => {
  const r=await fetch(path,{method,credentials:'include',headers:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  const data=await r.json(); if(!r.ok) throw Error(data.error || 'Request failed.'); return data;
};
const today=()=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;};
const methods=['Cash','UPI','Card','Bank transfer','Credit','Mixed payment'];
const reasons=['Customer details pending','Cash transaction details pending','Vehicle service in progress','Product details pending','Payment details pending','Other'];
export function ProductSearch({onSelect}:{onSelect:(p:any)=>void}) {
  const [q,setQ]=useState(''),[results,setResults]=useState<any[]>([]),[state,setState]=useState('');
  useEffect(()=>{
    const term=q.trim().toLowerCase();
    if(!term){setResults([]);setState('');return;}
    const batteries=['Amaron','Exide'].map(brand=>({id:brand,kind:'preset',name:brand+' Battery',code:'85072000'}));
    setResults(batteries.filter(p=>(p.name+' '+p.code+' HSN battery').toLowerCase().includes(term)));
    setState('');
  },[q]);
  return <div className="product-search"><input placeholder="Search product or HSN/SAC" value={q} onChange={e=>setQ(e.target.value)}/>{state&&<small>{state}</small>}{q&&results.map(p=><button type="button" className="search-result" key={p.kind+p.id} onClick={()=>{onSelect(p);setQ('');setResults([]);}}>{p.description||p.name} · {p.hsnSac||p.code} {p.isVerified||p.verified?'✓':'(unverified)'}</button>)}</div>;
}
export function PaymentUpdate({id,onSaved}:{id:string;onSaved:()=>void}) {
  const [status,setStatus]=useState('UNPAID'),[method,setMethod]=useState('Cash'),[error,setError]=useState('');
  async function save(e:React.FormEvent){e.preventDefault();try{await request('/api/invoices/'+id+'/payment','PATCH',{paymentStatus:status,paymentMethod:method});onSaved();}catch(e){setError((e as Error).message);}}
  return <form className="modal-card" onSubmit={save}><h2>Update payment</h2>{error&&<div className="alert">{error}</div>}
    <label>Status<select value={status} onChange={e=>setStatus(e.target.value)}><option value="UNPAID">Unpaid</option><option value="PARTIALLY_PAID">Partially paid</option><option value="PAID">Paid</option></select></label>
    <label>Method<select value={method} onChange={e=>setMethod(e.target.value)}>{methods.map(x=><option key={x}>{x}</option>)}</select></label>
    <button className="primary">Save payment</button></form>;
}
