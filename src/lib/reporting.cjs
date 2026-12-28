// Amounts are integer minor units. Periods use the recorded business date.
function summarize(records,year) {
  const prefix=String(year)+"-";
  const byType=type=>records.filter(r=>r.type===type);
  const inYear=r=>String(r.date || "").startsWith(prefix);
  const payments=byType("payments"), invoices=byType("invoices"), expenses=byType("expenses");
  const monthly=Array.from({length:12},(_,i)=>{
    const month=prefix+String(i+1).padStart(2,"0");
    const sum=rows=>rows.filter(r=>String(r.date || "").startsWith(month)).reduce((a,r)=>a+r.amount,0);
    return {month:i+1,revenue:sum(payments),expenses:sum(expenses)};
  });
  const balance=invoice=>Math.max(0,invoice.amount-payments.filter(p=>p.invoiceId===invoice.id).reduce((a,p)=>a+p.amount,0));
  const clients=byType("clients").map(c=>{
    const bills=invoices.filter(i=>i.clientId===c.id);
    const receipts=payments.filter(p=>inYear(p) && bills.some(i=>i.id===p.invoiceId));
    return {id:c.id,name:c.name,revenue:receipts.reduce((a,p)=>a+p.amount,0),outstanding:bills.reduce((a,i)=>a+balance(i),0)};
  }).sort((a,b)=>b.revenue-a.revenue);
  const projects=byType("projects").map(p=>({id:p.id,name:p.name,status:p.status,progress:p.progress || 0,
    invoiced:invoices.filter(i=>i.projectId===p.id).reduce((a,i)=>a+i.amount,0)}));
  return {year:Number(year),monthly,revenue:payments.filter(inYear).reduce((a,p)=>a+p.amount,0),
    expenses:expenses.filter(inYear).reduce((a,e)=>a+e.amount,0),outstanding:invoices.reduce((a,i)=>a+balance(i),0),clients,projects};
}
module.exports={summarize};
