"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "./icons";

type RecordSummary = { id: string; type: string; name: string; status: string; date?: string; amount: number; invoiceId?: string };
type View = "work-overview" | "upcoming" | "finance-overview";
const currency = (amount: number) => "₦" + (amount / 100).toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dateKey = (date: Date) => [date.getFullYear(), String(date.getMonth()+1).padStart(2,"0"), String(date.getDate()).padStart(2,"0")].join("-");
const recordLink = (record: RecordSummary) => "/workspace/" + record.type + "?record=" + encodeURIComponent(record.id);

export function WorkspaceOverviews({ section, records }: { section: View; records: RecordSummary[] }) {
  const [range, setRange] = useState<"all" | "overdue" | "week" | "month">("all");
  const now = new Date();
  const today = dateKey(now);
  const end = (days: number) => {
    const date = new Date(now);
    date.setDate(date.getDate()+days);
    return dateKey(date);
  };
  const payments = records.filter(r => r.type === "payments");
  const paid = (id: string) => payments.filter(p => p.invoiceId === id).reduce((sum,p) => sum+p.amount,0);
  const invoices = records.filter(r => r.type === "invoices" && r.status !== "Cancelled");
  const balance = (r: RecordSummary) => Math.max(0,r.amount-paid(r.id));
  const due = records.filter(r => r.date && /^\d{4}-\d{2}-\d{2}$/.test(r.date) &&
    ((r.type === "tasks" && !["Completed","Archived","Cancelled"].includes(r.status)) ||
    (r.type === "invoices" && r.status !== "Cancelled" && balance(r)>0)))
    .sort((a,b) => (a.date || "").localeCompare(b.date || ""));

  if (section === "upcoming") {
    const visible = due.filter(r => range === "all" || (range === "overdue" ? r.date! < today :
      r.date! >= today && r.date! <= end(range === "week" ? 7 : 30)));
    return <>
      <div className="page-heading"><div><div className="eyebrow plain">WORK MANAGEMENT</div><h1>Upcoming deadlines</h1><p>Track open tasks and unpaid invoices by due date.</p></div>
        <Link className="button primary" href="/workspace/tasks?create=1"><Icon name="plus" size={17}/> Add task</Link>
      </div>
      <section className="panel overview-panel">
        <div className="overview-filters" aria-label="Filter deadlines">
          {([["all","All open"],["overdue","Overdue"],["week","Next 7 days"],["month","Next 30 days"]] as const).map(([value,label]) =>
            <button key={value} className={range === value ? "overview-filter selected" : "overview-filter"} aria-pressed={range === value} onClick={() => setRange(value)}>{label}</button>)}
        </div>
        {visible.length ? <div className="overview-list">{visible.map(r => <Link className="overview-list-row" href={recordLink(r)} key={r.type+r.id}>
          <span className="overview-icon"><Icon name={r.type === "tasks" ? "check" : "receipt"}/></span>
          <span><strong>{r.name}</strong><small>{r.type === "tasks" ? "Task" : "Invoice"} · {r.date}</small></span>
          <span className="status-badge">{r.date! < today ? "Overdue" : r.date === today ? "Today" : "Upcoming"}</span>
          <Icon name="arrow" size={17}/>
        </Link>)}</div> : <p className="empty">No open deadlines match this period.</p>}
      </section>
    </>;
  }

  const work = section === "work-overview";
  const cards = work ? [
    { path:"clients", label:"Clients", icon:"users", description:"Contacts and relationships", value:records.filter(r=>r.type==="clients").length },
    { path:"projects", label:"Projects", icon:"folder", description:"Deliverables and progress", value:records.filter(r=>r.type==="projects" && !["Completed","Cancelled"].includes(r.status)).length },
    { path:"tasks", label:"Open tasks", icon:"check", description:"Work to complete", value:records.filter(r=>r.type==="tasks" && !["Completed","Archived","Cancelled"].includes(r.status)).length },
    { path:"upcoming", label:"Open deadlines", icon:"calendar", description:"Tasks and invoices with due dates", value:due.length }
  ] : [
    { path:"payments", label:"Payments received", icon:"wallet", description:"Recorded receipts", value:currency(payments.reduce((sum,p)=>sum+p.amount,0)) },
    { path:"invoices", label:"Outstanding", icon:"receipt", description:"Remaining invoice balances", value:currency(invoices.reduce((sum,i)=>sum+balance(i),0)) },
    { path:"expenses", label:"Expenses", icon:"wallet", description:"Recorded business spending", value:currency(records.filter(r=>r.type==="expenses").reduce((sum,r)=>sum+r.amount,0)) },
    { path:"quotations", label:"Quotations", icon:"file", description:"Client quotations", value:records.filter(r=>r.type==="quotations").length }
  ];
  return <>
    <div className="page-heading"><div><div className="eyebrow plain">{work ? "WORK MANAGEMENT" : "FINANCE"}</div>
      <h1>{work ? "Work overview" : "Finance overview"}</h1>
      <p>{work ? "Navigate your clients, projects and open work." : "See your recorded receipts, expenses and outstanding balances."}</p></div>
      <Link className="button primary" href={work ? "/workspace/tasks?create=1" : "/workspace/invoices?create=1"}><Icon name="plus" size={17}/> {work ? "Add task" : "Add invoice"}</Link>
    </div>
    <div className="overview-grid">{cards.map(card => <Link className="overview-card" key={card.path} href={"/workspace/"+card.path}>
      <span className="overview-icon"><Icon name={card.icon}/></span><small>{card.label}</small><strong>{card.value}</strong>
      <span>{card.description}</span><span className="overview-card-link">Open <Icon name="arrow" size={15}/></span>
    </Link>)}</div>
    <section className="panel overview-panel"><div className="panel-heading"><h2>Related pages</h2></div>
      <div className="overview-links">{(work ? [["calendar","Calendar"],["upcoming","Upcoming deadlines"]] : [["reports","Reports"],["upcoming","Upcoming deadlines"]]).map(([path,label]) =>
        <Link key={path} className="button secondary" href={"/workspace/"+path}>{label} <Icon name="arrow" size={15}/></Link>)}</div>
    </section>
  </>;
}
