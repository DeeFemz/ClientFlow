"use strict";
const sections = [
  ["dashboard","Dashboard","▦"],["clients","Clients","♙"],["projects","Projects","▱"],
  ["tasks","Tasks","☑"],["invoices","Invoices","▤"],["quotations","Quotations","▧"],
  ["payments","Payments","◈"],["expenses","Expenses","▣"],["calendar","Calendar","▦"],
  ["reports","Reports","▥"],["settings","Settings","⚙"]
];
const editable = ["clients","projects","tasks","invoices","quotations","payments","expenses"];
const app = document.getElementById("app");
let db = {records:[]}, section = "dashboard", query = "", editing = null, menu = false;
const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = k => "₦" + (Number(k || 0)/100).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const title = t => sections.find(s=>s[0]===t)?.[1] || "Dashboard";
const singular = t => ({clients:"client",projects:"project",tasks:"task",invoices:"invoice",quotations:"quotation",payments:"payment",expenses:"expense"}[t] || t);
const records = t => db.records.filter(r=>r.type===t);
const find = id => db.records.find(r=>r.id===id);
const today = () => {const d=new Date();return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-")};
const paid = id => records("payments").filter(r=>r.invoiceId===id).reduce((a,r)=>a+r.amount,0);
const balance = r => Math.max(0,r.amount-paid(r.id));
const status = r => r.type==="invoices" ? balance(r)===0 ? "Paid" : paid(r.id)>0 ? "Partially paid" : r.date && r.date<today() ? "Overdue" : "Unpaid" : r.status;
const brand = '<span class="brand"><span class="brand-mark"><svg viewBox="0 0 32 32" fill="none"><path d="M8 20V12a4 4 0 0 1 4-4h8M12 24h8a4 4 0 0 0 4-4v-8" stroke="white" stroke-width="3.5" stroke-linecap="round"/><path d="m12 17 5-5m-2 8 5-5" stroke="#a9f1d8" stroke-width="3.5" stroke-linecap="round"/></svg></span>ClientFlow<span class="brand-dot">.</span></span>';
async function request(method="GET",body) {
  const response=await fetch("/api/records",{method,headers:{"Content-Type":"application/json"},...(body ? {body:JSON.stringify(body)} : {})});
  const data=await response.json();
  if(!response.ok) throw new Error(data.error || "Unable to save.");
  db=data;
}
function go() {
  const hash=location.hash.slice(1);
  section=sections.some(s=>s[0]===hash) ? hash : "dashboard";
  query="";menu=false;editing=null;render();
}
function nav() {
  return '<aside class="sidebar live-sidebar '+(menu?'open':'')+'"><div class="live-brand">'+brand+'</div><div class="workspace-switch"><span class="workspace-avatar">C</span><div><strong>My business</strong><small>Local workspace</small></div></div><div class="nav-caption">WORKSPACE</div><nav class="workspace-nav">'+sections.map(([id,label,icon])=>'<a href="#'+id+'" class="side-link '+(section===id?'active':'')+'"><span class="live-icon">'+icon+'</span>'+label+'</a>').join("")+'</nav><p class="live-footer">ClientFlow · Local application</p></aside>';
}
function cards() {
  const payments=records("payments"), invoices=records("invoices");
  const metrics=[["◈","Payments received",money(payments.reduce((a,r)=>a+r.amount,0)),"purple"],["♙","Total clients",records("clients").length,"mint"],["▱","Active projects",records("projects").filter(r=>!["Completed","Cancelled"].includes(r.status)).length,"peach"],["▤","Outstanding",money(invoices.reduce((a,r)=>a+balance(r),0)),"blue"]];
  return '<div class="metric-grid">'+metrics.map(([icon,label,value,color])=>'<div class="metric-card"><span class="metric-icon '+color+'">'+icon+'</span><span class="metric-label">'+label+'</span><strong>'+value+'</strong></div>').join("")+'</div>';
}
function chart() {
  const now=new Date(), months=[];
  for(let i=5;i>=0;i--){
    const d=new Date(now.getFullYear(),now.getMonth()-i,1);
    const prefix=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
    months.push({label:d.toLocaleString("en",{month:"short"}),amount:records("payments").filter(p=>p.date.startsWith(prefix)).reduce((a,p)=>a+p.amount,0)});
  }
  const max=Math.max(1,...months.map(m=>m.amount));
  return '<section class="panel"><div class="panel-heading"><div><h2>Payment overview</h2><p>Receipts over the last six months</p></div></div><div class="live-chart">'+months.map(m=>'<div class="live-bar-col" title="'+esc(money(m.amount))+'"><small>'+ (m.amount ? esc(money(m.amount)) : '')+'</small><div class="live-bar" style="height:'+Math.round(m.amount/max*130)+'px"></div><small>'+m.label+'</small></div>').join("")+'</div></section>';
}
function empty(t) {
  return '<div class="live-empty"><div class="feature-icon" style="margin:auto">＋</div><h3>No '+esc(t)+' yet</h3><p>Add your first record to get started.</p><button class="button primary" data-add="'+t+'">Add '+singular(t)+'</button></div>';
}
function table(list,t) {
  if(!list.length) return editable.includes(t) ? empty(t) : '<p class="empty">No scheduled work yet.</p>';
  return '<div class="table-wrap"><table><thead><tr><th>Name</th><th>Details</th><th>Status</th><th>Date</th><th>Amount</th><th>Actions</th></tr></thead><tbody>'+list.map(r=>{
    const related=find(r.clientId) || find(r.projectId) || find(r.invoiceId);
    const details=related?.name || r.detail || "—";
    return '<tr><td><strong>'+esc(r.name)+'</strong></td><td>'+esc(details)+'</td><td><span class="status-badge">'+esc(status(r))+'</span></td><td>'+esc(r.date || "—")+'</td><td>'+(r.amount ? money(r.amount) : "—")+'</td><td><button class="row-action" data-edit="'+r.id+'">Edit</button>'+(r.type==="invoices"?'<button class="row-action" data-print="'+r.id+'">Print</button>':'')+'<button class="row-action delete" data-delete="'+r.id+'">Delete</button></td></tr>';
  }).join("")+'</tbody></table></div>';
}
function dashboard() {
  const tasks=records("tasks").filter(r=>r.status!=="Completed").sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5);
  const projects=records("projects").slice(-5).reverse();
  return '<div class="page-heading"><div><div class="eyebrow plain">WORKSPACE OVERVIEW</div><h1>Business overview</h1><p>Track your clients, projects and payments in one place.</p></div><button class="button primary" data-add="clients">＋ Add client</button></div>'+
    (!db.records.length?'<div class="live-welcome"><h2>Welcome to ClientFlow</h2><p>Start by adding a client, then create a project and invoice. Your records are saved on this computer.</p></div>':'')+
    cards()+'<div class="dashboard-grid live-section">'+chart()+'<section class="panel"><div class="panel-heading"><div><h2>Upcoming tasks</h2><p>Open work</p></div><a class="small-link" href="#tasks">View all</a></div>'+
    (tasks.length?tasks.map(r=>'<div class="task-row"><input type="checkbox" data-complete="'+r.id+'" aria-label="Complete task"><span><strong>'+esc(r.name)+'</strong><small>'+esc(r.date || "No due date")+'</small></span></div>').join(""):'<p class="empty">No open tasks.</p>')+
    '</section></div><section class="panel live-section"><div class="panel-heading"><div><h2>Recent projects</h2><p>Latest client work</p></div><a class="small-link" href="#projects">View projects →</a></div>'+table(projects,"projects")+'</section>';
}
function content() {
  if(section==="dashboard") return dashboard();
  if(section==="reports") return '<div class="page-heading"><div><div class="eyebrow plain">WORKSPACE</div><h1>Reports</h1><p>Financial summary from your recorded payments.</p></div></div>'+cards()+'<div class="live-section">'+chart()+'</div>';
  if(section==="calendar") {
    const scheduled=db.records.filter(r=>["tasks","projects"].includes(r.type)&&r.date).sort((a,b)=>a.date.localeCompare(b.date));
    return '<div class="page-heading"><div><h1>Calendar</h1><p>Scheduled projects and tasks in date order.</p></div><button class="button primary" data-add="tasks">＋ Add task</button></div><section class="panel">'+table(scheduled,"calendar")+'</section>';
  }
  if(section==="settings") return '<div class="page-heading"><div><h1>Settings</h1><p>Local workspace information.</p></div></div><section class="panel"><h2>Workspace storage</h2><p class="live-subtitle">Records are saved on the server computer in data/workspace.json. This local edition uses Nigerian naira.</p><button class="button secondary live-section" id="export">Export records as JSON</button></section>';
  const list=records(section).filter(r=>(r.name+" "+r.detail+" "+(find(r.clientId)?.name || "")).toLowerCase().includes(query.toLowerCase())).slice().reverse();
  return '<div class="page-heading"><div><div class="eyebrow plain">WORKSPACE</div><h1>'+title(section)+'</h1><p>Manage your '+title(section).toLowerCase()+' records.</p></div><button class="button primary" data-add="'+section+'">＋ Add '+singular(section)+'</button></div><section class="panel"><div class="panel-heading live-toolbar"><h2>'+title(section)+'</h2><input class="live-search" id="search" placeholder="Search records…" value="'+esc(query)+'" aria-label="Search records"></div><div id="results">'+table(list,section)+'</div></section>';
}
function render() {
  app.innerHTML='<div class="workspace">'+(menu?'<button class="sidebar-backdrop" data-menu aria-label="Close navigation"></button>':'')+nav()+
    '<main class="workspace-main"><header class="workspace-header live-header"><div class="header-crumb"><button class="icon-button mobile-menu" data-menu aria-label="Open navigation">☰</button><span>Workspace</span><span>/</span><strong>'+title(section)+'</strong></div><span class="live-status">Local app</span></header><div class="workspace-content live-content">'+content()+'<p class="live-footer">ClientFlow · Business workspace</p></div></main></div>';
}
function options(type,selected) {
  return '<option value="">Select '+singular(type)+'</option>'+records(type).map(r=>'<option value="'+r.id+'" '+(r.id===selected?'selected':'')+'>'+esc(r.name)+'</option>').join("");
}
function selectField(label,key,type,value,required=false) {
  return '<label>'+label+'<select name="'+key+'" '+(required?'required':'')+'>'+options(type,value)+'</select></label>';
}
function showForm(type,id) {
  const r=find(id) || {};
  editing={type,id:id || ""};
  const overlay=document.createElement("div");
  overlay.className="modal-overlay";overlay.id="editor";
  let fields='<label>'+(type==="invoices"?"Invoice reference":type==="quotations"?"Quotation reference":"Name")+'<input name="name" required maxlength="160" value="'+esc(r.name || "")+'" placeholder="'+(type==="invoices"?"CF-1001":"Enter name")+'"></label>';
  if(["projects","invoices","quotations"].includes(type)) fields+=selectField("Client","clientId","clients",r.clientId,true);
  if(["tasks","invoices","quotations"].includes(type)) fields+=selectField("Project (optional)","projectId","projects",r.projectId);
  if(type==="payments") fields+=selectField("Invoice","invoiceId","invoices",r.invoiceId,true);
  if(["invoices","quotations"].includes(type)) {
    const items=r.items?.length?r.items:[{description:r.detail || "",amount:r.amount || 0}];
    fields+='<div id="line-items"><strong>Line items</strong>'+items.map(item=>lineField(item)).join("")+'</div><button type="button" class="button secondary" id="add-line">＋ Add line</button><p id="line-total" class="live-subtitle"></p>';
  }
  if(["projects","payments","expenses"].includes(type)) fields+='<label>Amount (₦)<input name="amount" type="number" min="0.01" step="0.01" required value="'+(r.amount ? r.amount/100 : '')+'"></label>';
  if(type!=="clients") fields+='<label>'+(type==="invoices"?"Due date":"Date")+'<input name="date" type="date" value="'+esc(r.date || today())+'"></label>';
  if(type==="projects" || type==="tasks") {
    const values=type==="projects"?["Pending","In progress","In review","Completed","Cancelled"]:["To do","In progress","Completed"];
    fields+='<label>Status<select name="status">'+values.map(v=>'<option '+(r.status===v?'selected':'')+'>'+v+'</option>').join("")+'</select></label>';
  }
  fields+='<label>'+(type==="clients"?"Contact details":"Notes or description")+'<textarea name="detail" maxlength="2000">'+esc(r.detail || "")+'</textarea></label>';
  overlay.innerHTML='<div class="modal live-modal" role="dialog" aria-modal="true" aria-labelledby="edit-title"><div class="panel-heading"><h2 id="edit-title">'+(id?"Edit ":"Add ")+singular(type)+'</h2><button class="icon-button" data-close aria-label="Close">×</button></div><form id="record-form">'+fields+'<div id="form-error" role="alert"></div><div class="modal-actions"><button type="button" class="button secondary" data-close>Cancel</button><button class="button primary" type="submit">Save record</button></div></form></div>';
  document.body.appendChild(overlay);
  if(["invoices","quotations"].includes(type)) {
    const lines=overlay.querySelector("#line-items");
    const total=()=>{const n=[...lines.querySelectorAll('[name="lineAmount"]')].reduce((a,el)=>a+Number(el.value || 0),0);overlay.querySelector("#line-total").textContent="Total: "+money(Math.round(n*100));};
    overlay.querySelector("#add-line").onclick=()=>{lines.insertAdjacentHTML("beforeend",lineField({}));total()};
    lines.addEventListener("input",total);
    lines.addEventListener("click",e=>{if(e.target.matches("[data-remove-line]") && lines.querySelectorAll(".line-field").length>1){e.target.closest(".line-field").remove();total()}});
    total();
  }
  overlay.querySelector("input")?.focus();
  overlay.querySelector("form").onsubmit=async e=>{
    e.preventDefault();const f=new FormData(e.currentTarget), value=Object.fromEntries(f.entries());
    value.amount=Math.round(Number(value.amount || 0)*100);
    if(["invoices","quotations"].includes(type)) {
      const descriptions=f.getAll("lineDescription"), amounts=f.getAll("lineAmount");
      value.items=descriptions.map((description,i)=>({description,amount:Math.round(Number(amounts[i])*100)}));
      value.amount=value.items.reduce((sum,item)=>sum+item.amount,0);
      delete value.lineDescription;delete value.lineAmount;
    }
    if(!value.status) value.status=type==="tasks"?"To do":"Active";
    const submit=overlay.querySelector('[type="submit"]');submit.disabled=true;
    try {await request(id?"PATCH":"POST",{type,id:id || "",record:value});overlay.remove();editing=null;render();}
    catch(err){overlay.querySelector("#form-error").innerHTML='<p class="live-error">'+esc(err.message)+'</p>';submit.disabled=false;}
  };
}
function lineField(item) {
  return '<div class="line-field"><label>Description<input name="lineDescription" required value="'+esc(item.description || "")+'"></label><label>Amount (₦)<input name="lineAmount" type="number" min="0.01" step="0.01" required value="'+(item.amount ? item.amount/100 : '')+'"></label><button type="button" class="row-action delete" data-remove-line>Remove</button></div>';
}
function printInvoice(id) {
  const r=find(id); if(!r) return;
  const w=window.open("","_blank");if(!w) return;
  const lineRows=(r.items?.length?r.items:[{description:r.detail || "Services",amount:r.amount}]).map(item=>'<tr><td>'+esc(item.description)+'</td><td>'+money(item.amount)+'</td></tr>').join("");
  w.document.write('<!doctype html><html><head><title>'+esc(r.name)+'</title><style>body{font:16px system-ui;max-width:720px;margin:50px auto;color:#20213d}h1{color:#5542ce}table{width:100%;border-collapse:collapse}td,th{padding:12px;border-bottom:1px solid #ddd;text-align:left}</style></head><body><h1>ClientFlow · Invoice</h1><h2>'+esc(r.name)+'</h2><p>Client: '+esc(find(r.clientId)?.name || "—")+'</p><p>Due: '+esc(r.date || "—")+'</p><table><tr><th>Description</th><th>Amount</th></tr><tr><td>'+esc(r.detail || "Services")+'</td><td>'+money(r.amount)+'</td></tr></table><p>Total: '+money(r.amount)+'</p><p>Paid: '+money(paid(id))+'</p><p>Balance: '+money(balance(r))+'</p><button onclick="window.print()">Print / save PDF</button></body></html>');
  if(r.items?.length) w.document.querySelector("table").innerHTML='<tr><th>Description</th><th>Amount</th></tr>'+lineRows;
  w.document.close();w.print();
}
document.addEventListener("click",async e=>{
  const el=e.target.closest("button,a");if(!el) return;
  const d=el.dataset;
  if("menu" in d){menu=!menu;render()}
  if(d.add) showForm(d.add);
  if(d.edit){const r=find(d.edit);if(r) showForm(r.type,r.id)}
  if("close" in d){document.getElementById("editor")?.remove();editing=null}
  if(d.print) printInvoice(d.print);
  if(d.delete){
    const r=find(d.delete);if(!r || !confirm("Delete "+r.name+"?")) return;
    try{await request("DELETE",{type:r.type,id:r.id});render()}catch(err){alert(err.message)}
  }
  if(d.complete){
    const r=find(d.complete);if(!r) return;
    try{await request("PATCH",{type:"tasks",id:r.id,record:{status:"Completed"}});render()}catch(err){alert(err.message)}
  }
  if(el.id==="export"){
    const url=URL.createObjectURL(new Blob([JSON.stringify(db,null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="clientflow-workspace.json";a.click();URL.revokeObjectURL(url);
  }
});
document.addEventListener("input",e=>{
  if(e.target.id!=="search") return;
  query=e.target.value;
  const list=records(section).filter(r=>(r.name+" "+r.detail+" "+(find(r.clientId)?.name || "")).toLowerCase().includes(query.toLowerCase())).slice().reverse();
  document.getElementById("results").innerHTML=table(list,section);
});
document.addEventListener("keydown",e=>{if(e.key==="Escape"){document.getElementById("editor")?.remove();editing=null;if(menu){menu=false;render()}}});
window.addEventListener("hashchange",go);
request().then(go).catch(err=>{app.innerHTML='<div class="panel" style="margin:24px"><h2>Unable to load workspace</h2><p>'+esc(err.message)+'</p><button class="button primary" onclick="location.reload()">Retry</button></div>'});
