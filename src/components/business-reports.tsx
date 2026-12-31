"use client";

import { useMemo, useState } from "react";
import reporting from "@/lib/reporting.cjs";

type Records=Parameters<typeof reporting.summarize>[0];
const money=(n:number)=>"₦"+(n/100).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const monthNames=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
export function BusinessReports({records}:{records:Records}) {
  const current=new Date().getFullYear();
  const [year,setYear]=useState(current);
  const years=Array.from(new Set([current,...records.flatMap(r=>{
    const match=typeof r.date==="string" ? /^(\d{4})-\d{2}-\d{2}(?:$|T)/.exec(r.date) : null;
    const year=match ? Number(match[1]) : NaN;
    return Number.isInteger(year) && year>=1900 && year<=9999 ? [year] : [];
  })])).sort((a,b)=>b-a);
  const report=useMemo(()=>reporting.summarize(records,year),[records,year]);
  function exportReport() {
    const rows:(string|number)[][]=[
      ["ClientFlow report",year],["Revenue",(report.revenue/100).toFixed(2)],["Expenses",(report.expenses/100).toFixed(2)],
      ["Outstanding (all time)",(report.outstanding/100).toFixed(2)],[],
      ["Month","Revenue","Expenses"],...report.monthly.map(m=>[monthNames[m.month-1],(m.revenue/100).toFixed(2),(m.expenses/100).toFixed(2)]),[],
      ["Client","Revenue in selected year","Outstanding all time"],...report.clients.map(c=>[c.name,(c.revenue/100).toFixed(2),(c.outstanding/100).toFixed(2)]),[],
      ["Project","Status","Progress %","Invoiced all time"],...report.projects.map(p=>[p.name,p.status,p.progress,(p.invoiced/100).toFixed(2)])
    ];
    const csv=rows.map(row=>row.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\r\n");
    const url=URL.createObjectURL(new Blob(["\ufeff",csv],{type:"text/csv;charset=utf-8"}));
    const a=document.createElement("a");a.href=url;a.download="clientflow-report-"+year+".csv";a.click();URL.revokeObjectURL(url);
  }
  return <>
    <div className="page-heading"><div><div className="eyebrow plain">WORKSPACE</div><h1>Reports</h1><p>Financial and project summaries from recorded activity.</p></div>
      <div className="report-controls"><label>Year <select value={year} onChange={e=>setYear(Number(e.target.value))}>{years.map(y=><option key={y}>{y}</option>)}</select></label><button className="button primary" onClick={exportReport}>Export CSV</button></div>
    </div>
    <div className="metric-grid report-metrics">
      {[["Revenue in "+year,report.revenue],["Expenses in "+year,report.expenses],["Net cash flow",report.revenue-report.expenses],["Outstanding · all time",report.outstanding]].map(([label,value])=><div className="metric-card" key={label}><span className="metric-label">{label}</span><strong>{money(Number(value))}</strong></div>)}
    </div>
    <section className="panel report-panel"><div className="panel-heading"><div><h2>Monthly summary</h2><p>Recorded receipts and expenses in {year}</p></div></div>
      <div className="table-wrap"><table><thead><tr><th>Month</th><th>Revenue</th><th>Expenses</th><th>Net cash flow</th></tr></thead><tbody>{report.monthly.map(m=><tr key={m.month}><td>{monthNames[m.month-1]}</td><td>{money(m.revenue)}</td><td>{money(m.expenses)}</td><td>{money(m.revenue-m.expenses)}</td></tr>)}</tbody></table></div>
    </section>
    <section className="panel report-panel"><div className="panel-heading"><div><h2>Client performance</h2><p>Receipts in {year} and current outstanding balances</p></div></div>
      {report.clients.length ? <div className="table-wrap"><table><thead><tr><th>Client</th><th>Revenue</th><th>Outstanding</th></tr></thead><tbody>{report.clients.map(c=><tr key={c.id}><td>{c.name}</td><td>{money(c.revenue)}</td><td>{money(c.outstanding)}</td></tr>)}</tbody></table></div> : <p className="empty">No clients recorded yet.</p>}
    </section>
    <section className="panel report-panel"><div className="panel-heading"><div><h2>Project performance</h2><p>All-time invoiced totals and current progress</p></div></div>
      {report.projects.length ? <div className="table-wrap"><table><thead><tr><th>Project</th><th>Status</th><th>Progress</th><th>Invoiced</th></tr></thead><tbody>{report.projects.map(p=><tr key={p.id}><td>{p.name}</td><td>{p.status}</td><td>{p.progress}%</td><td>{money(p.invoiced)}</td></tr>)}</tbody></table></div> : <p className="empty">No projects recorded yet.</p>}
    </section>
  </>;
}
