import { z } from 'zod';

export const paymentMethods = ['Cash','UPI','Card','Bank transfer','Credit','Mixed payment'];
export const businessDate = (now = new Date()) => {
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(p=>[p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
};
export function financialYear(day) {
  const [year, month] = day.split('-').map(Number), start = month >= 4 ? year : year-1;
  return `${String(start).slice(-2)}-${String(start+1).slice(-2)}`;
}
export function validDay(value) {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value;
}
export function reviewFlag(transaction, supply, today = businessDate()) {
  const date = supply || transaction;
  return date && (Date.parse(today)-Date.parse(String(date).slice(0,10))) / 86400000 > 30 ? 'Review issuance deadline' : null;
}
const day = z.string().refine(validDay, 'Enter a valid date.');
export const serial = (prefix, year, number) => `${prefix}/${year}/${String(number).padStart(4,'0')}`;
export async function audit(tx, userId, action, entityType, entityId, details) {
  await tx.auditLog.create({data:{userId,action,entityType,entityId,details}});
}
export function registerBillingRoutes(app, db, auth, editable, admin) {
  const fail = (res, status, error) => res.status(status).json({error});
  app.get('/api/invoices/sequence',auth,admin,async(_req,res)=>res.json(await db.invoiceSequence.findMany({orderBy:{financialYear:'desc'}})));
  app.get('/api/billing/summary',auth,async(_req,res)=>{
    const [issued,cancelled,drafts,sales,methods,pending]=await Promise.all([
      db.invoice.count({where:{documentStatus:'FINALIZED'}}),db.invoice.count({where:{documentStatus:'CANCELLED'}}),
      db.invoice.count({where:{documentStatus:'DRAFT'}}),db.invoice.aggregate({where:{documentStatus:'FINALIZED'},_sum:{grandTotal:true}}),
      db.invoice.groupBy({by:['paymentMethod'],where:{documentStatus:'FINALIZED'},_sum:{grandTotal:true}}),
      db.invoice.count({where:{documentStatus:'FINALIZED',paymentStatus:{not:'PAID'}}})
    ]);
    res.json({issued,cancelled,drafts,totalSales:sales._sum.grandTotal||0,methods,pending});
  });
  app.get('/api/billing/transactions',auth,admin,async(req,res)=>{
    const from=String(req.query.from||''),to=String(req.query.to||'');
    if((from&&!validDay(from))||(to&&!validDay(to)))return fail(res,400,'Check the date range.');
    const rows=await db.invoice.findMany({where:{OR:[{transactionDate:{not:null}},{supplyDate:{not:null}}],...(from||to?{transactionDate:{...(from?{gte:new Date(from)}:{}),...(to?{lte:new Date(to)}:{})}}:{})},select:{id:true,invoiceNumber:true,transactionDate:true,supplyDate:true,documentStatus:true,paymentStatus:true,paymentMethod:true,grandTotal:true},orderBy:{transactionDate:'desc'},take:500});
    res.json({invoices:rows});
  });
  app.patch('/api/invoices/:id/payment',auth,admin,async(req,res)=>{
    const p=z.object({paymentStatus:z.enum(['UNPAID','PARTIALLY_PAID','PAID']),paymentMethod:z.enum(paymentMethods)}).safeParse(req.body);
    if(!p.success)return fail(res,400,'Check payment details.');
    const row=await db.$transaction(async tx=>{
      await tx.$queryRaw`SELECT id FROM Invoice WHERE id = ${req.params.id} FOR UPDATE`;
      const old=await tx.invoice.findUnique({where:{id:req.params.id}});
      if(!old||old.documentStatus!=='FINALIZED')return null;
      const updated=await tx.invoice.update({where:{id:old.id},data:{...p.data,updatedById:req.user.id}});
      await audit(tx,req.user.id,'invoice.payment.updated','invoice',old.id,{before:{paymentStatus:old.paymentStatus,paymentMethod:old.paymentMethod},after:p.data});return updated;
    });return row?res.json(row):fail(res,409,'Only issued invoices can have payment updates.');
  });
}
