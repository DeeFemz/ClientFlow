const sectionHref = type => type === "dashboard" ? "/dashboard" : "/workspace/" + type;

function notificationItems(activities, records, now = new Date()) {
  const localDate = date => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
  const today = localDate(now);
  const end = new Date(now);
  end.setDate(end.getDate()+7);
  const limit = localDate(end);
  const events = activities.slice().reverse().map(a => ({
    id:"activity:"+a.id, title:a.action+" "+a.name, description:a.type, at:a.at,
    href:sectionHref(a.type)+(records.some(r=>r.id===a.recordId)?"?record="+encodeURIComponent(a.recordId):"")
  }));
  const deadlines = records.filter(r => {
    if (!r.date || r.date > limit) return false;
    if (r.type === "tasks") return r.status !== "Completed";
    if (r.type !== "invoices" || r.status === "Cancelled") return false;
    const paid = records.filter(p=>p.type==="payments" && p.invoiceId===r.id).reduce((sum,p)=>sum+p.amount,0);
    return paid < r.amount;
  }).sort((a,b)=>a.date.localeCompare(b.date)).map(r=>({
    id:"due:"+r.id+":"+r.date, title:r.name,
    description:(r.date<today?"Overdue ":"Due soon ")+(r.type==="tasks"?"task":"invoice"),
    at:r.date, href:sectionHref(r.type)+"?record="+encodeURIComponent(r.id)
  }));
  return [...deadlines,...events];
}
module.exports = {sectionHref,notificationItems};

