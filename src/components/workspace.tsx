"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { Brand, Icon } from "./icons";
import { RevenueChart } from "./chart";
import { navigation } from "@/lib/navigation";

type Row = {id: string; type: string; name: string; detail: string; amount: number; status: string; date: string};
const initial: Row[] = [
  {id:"c1",type:"clients",name:"Victoria Anderson",detail:"victoria@example.com",amount:0,status:"Active",date:""},
  {id:"c2",type:"clients",name:"Amara Studio",detail:"hello@example.com",amount:0,status:"Active",date:""},
  {id:"c3",type:"clients",name:"David Okeke",detail:"david@example.com",amount:0,status:"Active",date:""},
  {id:"p1",type:"projects",name:"Victoria’s wedding",detail:"Victoria Anderson",amount:350000,status:"In progress",date:"2027-02-20"},
  {id:"p2",type:"projects",name:"Brand campaign shoot",detail:"Amara Studio",amount:275000,status:"In review",date:"2027-02-24"},
  {id:"p3",type:"projects",name:"Portrait session",detail:"David Okeke",amount:225000,status:"Pending",date:"2027-03-02"},
  {id:"i1",type:"invoices",name:"CF-1042",detail:"Victoria Anderson",amount:350000,status:"Partially paid",date:"2027-02-20"},
  {id:"i2",type:"invoices",name:"CF-1043",detail:"Amara Studio",amount:275000,status:"Paid",date:"2027-02-24"},
  {id:"i3",type:"invoices",name:"CF-1044",detail:"David Okeke",amount:225000,status:"Paid",date:"2027-03-02"},
  {id:"m1",type:"payments",name:"Wedding deposit",detail:"CF-1042",amount:150000,status:"Received",date:"2027-02-10"},
  {id:"m2",type:"payments",name:"Campaign payment",detail:"CF-1043",amount:275000,status:"Received",date:"2027-02-12"},
  {id:"m3",type:"payments",name:"Portrait payment",detail:"CF-1044",amount:225000,status:"Received",date:"2027-02-13"},
  {id:"t1",type:"tasks",name:"Confirm wedding shoot schedule",detail:"Victoria’s wedding",amount:0,status:"To do",date:"2027-02-18"},
  {id:"t2",type:"tasks",name:"Review campaign edits",detail:"Brand campaign shoot",amount:0,status:"To do",date:"2027-02-22"},
];
const initialJSON = JSON.stringify(initial);
const key = "clientflow-demo-v1";
const subscribe = (fn: () => void) => { window.addEventListener("storage",fn); window.addEventListener("clientflow-change",fn); return () => {window.removeEventListener("storage",fn); window.removeEventListener("clientflow-change",fn);}; };
const snapshot = () => { try { return localStorage.getItem(key) || initialJSON; } catch { return initialJSON; } };
const serverSnapshot = () => initialJSON;
function save(rows: Row[]) { localStorage.setItem(key,JSON.stringify(rows)); window.dispatchEvent(new Event("clientflow-change")); }
const money = (n: number) => "₦" + n.toLocaleString("en-NG");
const editable = ["clients","projects","tasks","invoices","quotations","payments","expenses"];
const labelFor = (s: string) => navigation.find(n => n.slug === s)?.label || "Dashboard";
const hrefFor = (s: string) => s === "dashboard" ? "/dashboard" : "/workspace/" + s;

export function Workspace({section}: {section: string}) {
  const json = useSyncExternalStore(subscribe,snapshot,serverSnapshot);
  const rows: Row[] = JSON.parse(json);
  const [menu,setMenu] = useState(false);
  const [modal,setModal] = useState<string | null>(null);
  const [query,setQuery] = useState("");
  const [notice,setNotice] = useState("");
  const payments = rows.filter(r => r.type === "payments");
  const revenue = payments.reduce((sum,r) => sum+r.amount,0);
  const invoices = rows.filter(r => r.type === "invoices");
  const outstanding = invoices.reduce((sum,r) => sum + Math.max(0,r.amount - payments.filter(p => p.detail === r.name).reduce((a,p) => a+p.amount,0)),0);
  const clients = rows.filter(r => r.type === "clients");
  const projects = rows.filter(r => r.type === "projects");
  const tasks = rows.filter(r => r.type === "tasks" && r.status !== "Completed");
  const current = rows.filter(r => r.type === section && (r.name+" "+r.detail).toLowerCase().includes(query.toLowerCase()));
  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!modal) return;
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();
    const detail = String(data.get("detail") || "").trim();
    const amount = Number(data.get("amount") || 0);
    if (!name) return;
    if (modal === "invoices" && invoices.some(i => i.name === name)) { setNotice("Invoice reference already exists."); return; }
    if (modal === "payments") {
      const invoice = invoices.find(i => i.name === detail);
      const received = payments.filter(p => p.detail === detail).reduce((a,p) => a+p.amount,0);
      if (!invoice || amount <= 0 || amount > invoice.amount-received) {setNotice("Choose an invoice and enter an amount within its outstanding balance."); return;}
    }
    const row: Row = {id:crypto.randomUUID(),type:modal,name,detail,amount,status: modal === "tasks" ? "To do" : modal === "invoices" ? "Sent" : modal === "payments" ? "Received" : modal === "projects" ? "Pending" : "Active",date:String(data.get("date") || "")};
    save([...rows,row]); setModal(null); setNotice(""); setQuery("");
  }
  const open = (type: string) => {setNotice(""); setModal(type);};
  const toggleTask = (id: string) => save(rows.map(r => r.id === id ? {...r,status:r.status === "Completed" ? "To do" : "Completed"} : r));
  return <div className="workspace">
    {menu && <button className="sidebar-backdrop" aria-label="Close navigation" onClick={() => setMenu(false)}/>}
    <aside className={menu ? "sidebar open" : "sidebar"}>
      <Link href="/" className="sidebar-brand"><Brand/></Link>
      <div className="workspace-switch"><span className="workspace-avatar">A</span><div><strong>Atlas Creative</strong><small>Demo workspace</small></div></div>
      <div className="nav-caption">WORKSPACE</div>
      <nav className="workspace-nav" aria-label="Workspace navigation">
        {navigation.map(n => <Link key={n.slug} href={hrefFor(n.slug)} className={section === n.slug ? "side-link active" : "side-link"} onClick={() => setMenu(false)}><Icon name={n.icon} size={19}/>{n.label}</Link>)}
      </nav>
      <Link className="sidebar-home" href="/">← Back to homepage</Link>
    </aside>
    <main className="workspace-main">
      <header className="workspace-header"><div className="header-crumb"><button className="icon-button mobile-menu" onClick={() => setMenu(true)} aria-label="Open navigation"><Icon name="menu"/></button><span>Workspace</span><span className="crumb-divider">/</span><strong>{labelFor(section)}</strong></div><div className="header-profile"><span className="demo-pill">Demo mode</span><span className="mini-avatar">AC</span></div></header>
      <div className="workspace-content">
      {section === "dashboard" ? <>
        <div className="page-heading"><div><div className="eyebrow plain">WORKSPACE OVERVIEW</div><h1>Business overview</h1><p>Here’s what’s happening across your workspace.</p></div><button className="button primary" onClick={() => open("clients")}><Icon name="plus" size={18}/> Add client</button></div>
        <div className="metric-grid">
          {[
            ["wallet","Payments received",money(revenue),"All recorded payments","purple"],
            ["users","Total clients",String(clients.length),"Client directory","mint"],
            ["folder","Active projects",String(projects.filter(p => p.status !== "Completed").length),"Projects in progress","peach"],
            ["receipt","Outstanding",money(outstanding),"Across unpaid invoices","blue"],
          ].map(([icon,title,value,caption,color]) => <div className="metric-card" key={title}><span className={"metric-icon "+color}><Icon name={icon} size={21}/></span><span className="metric-label">{title}</span><strong>{value}</strong><small>{caption}</small></div>)}
        </div>
        <div className="dashboard-grid">
          <section className="panel chart-panel"><div className="panel-heading"><div><h2>Revenue overview</h2><p>Illustrative six-month trend</p></div><span className="tiny-pill">Demo chart</span></div><RevenueChart/></section>
          <section className="panel task-panel"><div className="panel-heading"><div><h2>Upcoming tasks</h2><p>Work that needs attention</p></div><Link href="/workspace/tasks" className="small-link">View all</Link></div>
            {tasks.length ? tasks.map(t => <label className="task-row" key={t.id}><input type="checkbox" checked={false} onChange={() => toggleTask(t.id)}/><span><strong>{t.name}</strong><small>{t.detail}</small></span></label>) : <p className="empty">No open tasks.</p>}
          </section>
        </div>
        <section className="panel recent-panel"><div className="panel-heading"><div><h2>Recent projects</h2><p>Your latest client work</p></div><Link className="small-link" href="/workspace/projects">View projects <Icon name="arrow" size={15}/></Link></div><Rows rows={projects} onToggle={toggleTask}/></section>
      </> : <>
        <div className="page-heading"><div><div className="eyebrow plain">WORKSPACE</div><h1>{labelFor(section)}</h1><p>{editable.includes(section) ? "View and manage your demo records." : "Your workspace " + labelFor(section).toLowerCase() + " overview."}</p></div>{editable.includes(section) && <button className="button primary" onClick={() => open(section)}><Icon name="plus" size={18}/> Add {section === "quotations" ? "quotation" : section.replace(/s$/,"")}</button>}</div>
        {editable.includes(section) ? <section className="panel"><div className="panel-heading"><h2>{labelFor(section)}</h2><input className="search-input" placeholder="Search records…" value={query} onChange={e => setQuery(e.target.value)} aria-label="Search records"/></div><Rows rows={current} onToggle={toggleTask}/></section> :
          section === "reports" ? <section className="panel"><div className="panel-heading"><div><h2>Business summary</h2><p>Based on demo records</p></div></div><p>Payments received · <strong>{money(revenue)}</strong></p><p>Outstanding invoices · <strong>{money(outstanding)}</strong></p></section> :
          section === "calendar" ? <section className="panel"><div className="panel-heading"><h2>Scheduled work</h2></div><Rows rows={[...projects,...rows.filter(r => r.type === "tasks")].filter(r => r.date)} onToggle={toggleTask}/></section> :
          <section className="panel placeholder-panel"><span className="feature-icon"><Icon name={navigation.find(n => n.slug === section)?.icon || "grid"}/></span><h2>{labelFor(section)} is planned</h2><p>This area will be connected in a later development phase. Your demo workspace is available in the meantime.</p><Link href="/dashboard" className="button secondary">Back to dashboard</Link></section>}
      </>}
      <p className="demo-footnote">Demo workspace · Changes are stored in this browser.</p>
      </div>
    </main>
    {modal && <div className="modal-overlay" onMouseDown={e => {if(e.target === e.currentTarget) setModal(null);}}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div className="panel-heading"><h2 id="modal-title">Add {modal === "quotations" ? "quotation" : modal.replace(/s$/,"")}</h2><button className="icon-button" aria-label="Close dialog" onClick={() => setModal(null)}><Icon name="close"/></button></div>
      <form onSubmit={add}>
        <label>{modal === "invoices" ? "Invoice reference" : "Name"}<input name="name" required maxLength={120} autoFocus placeholder={modal === "invoices" ? "CF-1045" : "Enter a name"}/></label>
        <label>{modal === "clients" ? "Email or contact" : modal === "payments" ? "Invoice reference" : "Client or description"}
          {modal === "payments" ? <select name="detail" required defaultValue=""><option value="" disabled>Select invoice</option>{invoices.map(i => <option key={i.id} value={i.name}>{i.name} · {i.detail}</option>)}</select> : <input name="detail" placeholder={modal === "clients" ? "Email or phone" : "Enter details"} maxLength={160}/>}
        </label>
        {["projects","invoices","quotations","payments","expenses"].includes(modal) && <label>Amount (₦)<input name="amount" type="number" min="1" step="1" required/></label>}
        {modal !== "clients" && <label>Date<input name="date" type="date"/></label>}
        {notice && <p role="alert" className="form-error">{notice}</p>}
        <div className="modal-actions"><button type="button" className="button secondary" onClick={() => setModal(null)}>Cancel</button><button className="button primary" type="submit">Save record</button></div>
      </form>
    </div></div>}
  </div>;
}

function Rows({rows,onToggle}: {rows: Row[]; onToggle: (id: string) => void}) {
  if (!rows.length) return <p className="empty">No records to show yet.</p>;
  return <div className="table-wrap"><table><thead><tr><th>Name</th><th>Details</th><th>Status</th><th>Amount</th></tr></thead><tbody>{rows.map(r => <tr key={r.id}><td><strong>{r.name}</strong></td><td>{r.detail || "—"}</td><td>{r.type === "tasks" ? <button className="task-toggle" onClick={() => onToggle(r.id)}>{r.status}</button> : <span className="status-badge">{r.status}</span>}</td><td>{r.amount ? money(r.amount) : "—"}</td></tr>)}</tbody></table></div>;
}
