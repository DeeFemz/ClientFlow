"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { WorkspaceSidebar, WorkspaceTopbar } from "./workspace-chrome";
import { Icon } from "./icons";
import { navigation } from "@/lib/navigation";
import { BusinessReports } from "./business-reports";
import { WorkspaceOverviews } from "./workspace-overviews";
import { PaymentTrend } from "./payment-trend";
import { BusinessSettingsForm, settingsApi } from "./business-settings-form";
import { PlanComparison } from "./plan-comparison";
import { defaultBusinessSettings, type BusinessSettings } from "@/lib/business-settings";
import {defaultPreferences,readPreferences,formatLocalDate} from "@/lib/local-preferences";
import {useDialogFocus} from "./dialog-focus";
import {TaskWorkspace} from "./task-workspace";
import { createWorkspace, discoverWorkspaces, selectWorkspace, workspaceFetch, type WorkspaceOption } from "@/lib/workspace-client";
import dashboardCalculations from "@/lib/dashboard-calculations.cjs";

type Item = {description:string; amount:number};
type RecordType = {id:string; type:string; name:string; detail:string; amount:number; date:string;startDate?:string; clientId:string; projectId:string; invoiceId:string; status:string; items:Item[]; priority?:string; subtotal?:number; taxAmount?:number; taxRateBps?:number; email?:string; phone?:string; notes?:string; progress?:number; assignee?:string; paymentReference?:string; createdAt?:string;estimatedMinutes?:number;actualMinutes?:number;archived?:boolean;parentTaskId?:string;checklist?:{id:string;text:string;done:boolean}[];comments?:{id:string;text:string;at:string}[]};
type Activity = {id:string;action:string;type:string;recordId:string;name:string;clientId:string;projectId:string;at:string};
type Database = {version:number; records:RecordType[];activities?:Activity[];taskStatuses?:string[];invoiceSequence?:number};
const editable = ["clients","projects","tasks","invoices","quotations","payments","expenses"];
const singular:Record<string,string> = {clients:"client",projects:"project",tasks:"task",invoices:"invoice",quotations:"quotation",payments:"payment",expenses:"expense"};
const descriptions:Record<string,string> = {
  clients:"Keep client contacts and business notes together.",
  projects:"Track project progress, clients and deadlines.",
  tasks:"Organise work, priorities and upcoming deadlines.",
  invoices:"Review invoice amounts, due dates and payment status.",
  quotations:"Prepare and manage client quotations.",
  payments:"Track payments recorded against your invoices.",
  expenses:"Keep a record of business spending."
};
const money = (n:number) => "₦" + (n/100).toLocaleString("en-NG",{minimumFractionDigits:2,maximumFractionDigits:2});
const today = () => {
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,"0"),String(d.getDate()).padStart(2,"0")].join("-");
};
async function api(method="GET",body?:unknown,workspaceId?:string):Promise<Database> {
  const response=await workspaceFetch("/api/records",{method,cache:"no-store",headers:{"Content-Type":"application/json"},...(body ? {body:JSON.stringify(body)} : {})},workspaceId);
  const data=await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to save records.");
  return data;
}

function RecordEditor({type,record,rows,busy,error,defaultTaxRateBps,taskStatuses,parentTaskId,onClose,onSave}:{type:string;record?:RecordType;rows:RecordType[];busy:boolean;error:string;defaultTaxRateBps:number;taskStatuses:string[];parentTaskId?:string;onClose:()=>void;onSave:(record:unknown)=>Promise<void>}) {
  const initial=record?.items?.length ? record.items : [{description:record?.detail || "",amount:record?.subtotal ?? record?.amount ?? 0}];
  const [items,setItems]=useState<Item[]>(initial);
  const [taxRate,setTaxRate]=useState(String((record ? record.taxRateBps || 0 : defaultTaxRateBps)/100));
  const [dirty,setDirty]=useState(false);
  const dialogRef=useRef<HTMLDivElement>(null);
  useDialogFocus(true,dialogRef);
  function requestClose(){if(!dirty||window.confirm("Discard your unsaved changes?"))onClose();}
  useEffect(()=>{
    if(!dirty)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue="";};
    window.addEventListener("beforeunload",warn);return ()=>window.removeEventListener("beforeunload",warn);
  },[dirty]);
  const isDocument=["invoices","quotations"].includes(type);
  const hasAmount=["projects","payments","expenses"].includes(type);
  const options=(kind:string)=>rows.filter(r=>r.type===kind).map(r=><option key={r.id} value={r.id}>{r.name}</option>);
  const select=(label:string,name:"clientId"|"projectId"|"invoiceId",kind:string,required=false)=><label>{label}<select name={name} required={required} defaultValue={record?.[name] || ""}><option value="">Select {singular[kind]}</option>{options(kind)}</select></label>;
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f=new FormData(e.currentTarget);
    const value:Record<string,unknown>=Object.fromEntries(f.entries());
    value.amount=hasAmount ? Math.round(Number(value.amount || 0)*100) : 0;
    if(isDocument) {
      value.items=items;
      value.amount=items.reduce((a,i)=>a+i.amount,0);
      value.taxRateBps=Math.round(Number(taxRate || 0)*100);
    }
    await onSave(value);
  }
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape" && !busy) requestClose();};
    window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  });
  return <div className="modal-overlay" onMouseDown={e=>{if(e.target===e.currentTarget && !busy)requestClose();}}>
    <div ref={dialogRef} className="modal live-modal" role="dialog" aria-modal="true" aria-labelledby="edit-title">
      <div className="panel-heading"><h2 id="edit-title">{record ? "Edit " : "Add "}{singular[type]}</h2><button type="button" className="icon-button" onClick={requestClose} aria-label="Close dialog"><Icon name="close"/></button></div>
      <form onSubmit={submit} onChange={()=>setDirty(true)} onClick={e=>{if((e.target as HTMLElement).closest("button[type='button']")?.closest(".line-field"))setDirty(true);}}>
        <label>{isDocument ? (type==="invoices" ? "Invoice reference" : "Quotation reference") : "Name"}<input name="name" required={type!=="invoices" || !!record} autoFocus maxLength={160} placeholder={type==="invoices" && !record ? "Assigned automatically if left blank" : ""} defaultValue={record?.name || ""}/></label>
        {["projects","invoices","quotations"].includes(type) && select("Client","clientId","clients",true)}
        {["tasks","invoices","quotations"].includes(type) && select("Project (optional)","projectId","projects")}
        {type==="payments" && select("Invoice","invoiceId","invoices",true)}
        {type==="payments" && <label>Payment reference<input name="paymentReference" required={!record} maxLength={160} placeholder="Bank or transaction reference" defaultValue={record?.paymentReference || ""}/></label>}
        {hasAmount && <label>Amount (₦)<input type="number" name="amount" min="0.01" step="0.01" required defaultValue={record?.amount ? record.amount/100 : ""}/></label>}
        {isDocument && <div><strong>Line items</strong>{items.map((item,i)=><div key={i} className="line-field">
          <label>Description<input required value={item.description} onChange={e=>setItems(old=>old.map((v,j)=>i===j?{...v,description:e.target.value}:v))}/></label>
          <label>Amount (₦)<input type="number" min="0.01" step="0.01" required value={item.amount ? item.amount/100 : ""} onChange={e=>setItems(old=>old.map((v,j)=>i===j?{...v,amount:Math.round(Number(e.target.value)*100)}:v))}/></label>
          {items.length>1 && <button type="button" className="row-action delete" onClick={()=>setItems(old=>old.filter((_,j)=>i!==j))}>Remove line</button>}
        </div>)}
          <button type="button" className="button secondary" onClick={()=>{setDirty(true);setItems(old=>[...old,{description:"",amount:0}]);}}>＋ Add line</button>
          <label>Tax rate (%)<input type="number" min="0" max="100" step="0.01" value={taxRate} onChange={e=>setTaxRate(e.target.value)}/></label>
          <p className="live-subtitle">Subtotal: {money(items.reduce((a,i)=>a+i.amount,0))}</p>
          <p className="live-subtitle">Tax: {money(Math.round(items.reduce((a,i)=>a+i.amount,0)*Number(taxRate || 0)/100))}</p>
          <p className="live-subtitle">Total: {money(items.reduce((a,i)=>a+i.amount,0)+Math.round(items.reduce((a,i)=>a+i.amount,0)*Number(taxRate || 0)/100))}</p>
        </div>}
        {type!=="clients" && <label>{type==="invoices" ? "Due date" : type==="projects" || type==="tasks" ? "Deadline" : "Date"}<input type="date" name="date" defaultValue={record?.date || today()}/></label>}
        {["projects","tasks"].includes(type) && <label>Status<select name="status" defaultValue={record?.status || (type==="tasks"?(taskStatuses[0]||"To do"):"Pending")}>
          {(type==="tasks"?taskStatuses:["Pending","In progress","In review","Completed","Cancelled"]).map(s=><option key={s}>{s}</option>)}
        </select></label>}
        {type==="tasks" && <label>Priority<select name="priority" defaultValue={record?.priority || "Medium"}>{["Low","Medium","High","Urgent"].map(p=><option key={p}>{p}</option>)}</select></label>}
        {type==="tasks" && <label>Assignee name<input name="assignee" maxLength={160} defaultValue={record?.assignee || ""}/></label>}
        {type==="tasks" && <><input type="hidden" name="parentTaskId" value={record?.parentTaskId||parentTaskId||""}/><label>Start date<input type="date" name="startDate" defaultValue={record?.startDate||""}/></label><label>Estimated time (minutes)<input type="number" min="0" max="1000000" name="estimatedMinutes" defaultValue={record?.estimatedMinutes||0}/></label><label>Time spent (minutes)<input type="number" min="0" max="1000000" name="actualMinutes" defaultValue={record?.actualMinutes||0}/></label></>}
        {type==="projects" && <label>Progress (%)<input name="progress" type="number" min="0" max="100" step="1" defaultValue={record?.progress || 0}/></label>}
        {type==="clients" && <><label>Email<input name="email" type="email" maxLength={254} defaultValue={record?.email || ""}/></label><label>Phone<input name="phone" type="tel" maxLength={60} defaultValue={record?.phone || ""}/></label></>}
        <label>{type==="clients"?"Contact details (additional)":"Notes"}<textarea name="detail" maxLength={2000} defaultValue={record?.detail || ""}/></label>
        {type==="clients" && <label>Business notes<textarea name="notes" maxLength={2000} defaultValue={record?.notes || ""}/></label>}
        {error && <p className="live-error" role="alert">{error}</p>}
        <div className="modal-actions"><button type="button" className="button secondary" onClick={requestClose}>Cancel</button><button type="submit" className="button primary" disabled={busy}>{busy?"Saving…":"Save record"}</button></div>
      </form>
    </div>
  </div>;
}
const message = (e:unknown) => e instanceof Error ? e.message : "Something went wrong.";

export function LiveWorkspace({section,recordId,create=false,saved=false}:{section:string;recordId?:string;create?:boolean;saved?:boolean}) {
  const router=useRouter();
  const [db,setDb]=useState<Database>({version:1,records:[]});
  const [settings,setSettings]=useState<BusinessSettings>(defaultBusinessSettings);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState("");
  const [editor,setEditor]=useState<{type:string; record?:RecordType;parentTaskId?:string}|null>(create&&editable.includes(section)?{type:section}:null);
  const [printing,setPrinting]=useState<RecordType|null>(null);
  const [profile,setProfile]=useState<RecordType|null>(null);
  const [recordView,setRecordView]=useState<RecordType|null>(null);
  const [menu,setMenu]=useState(false);
  const [query,setQuery]=useState("");
  const [taskFilter,setTaskFilter]=useState("All");
  const [busy,setBusy]=useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const [notice,setNotice]=useState(saved?"Record saved.":"");
  const [preferences,setPreferences]=useState(defaultPreferences);
  const [taskStatuses,setTaskStatuses]=useState(["To do","In progress","Blocked","Completed"]);
  const [workspaces,setWorkspaces]=useState<WorkspaceOption[]>([]);
  const [workspaceId,setWorkspaceId]=useState("");
  const [hosted,setHosted]=useState(false);
  useEffect(()=>{
    const sync=()=>setPreferences(readPreferences());
    sync();window.addEventListener("storage",sync);window.addEventListener("clientflow-preferences",sync);
    return ()=>{window.removeEventListener("storage",sync);window.removeEventListener("clientflow-preferences",sync);};
  },[]);
  const loadWorkspaceData=useCallback(async(requestedWorkspaceId?:string)=>{
    const context=await discoverWorkspaces();
    const selectedId=requestedWorkspaceId && context.workspaces.some(workspace=>workspace.id===requestedWorkspaceId)
      ? requestedWorkspaceId
      : context.selectedId;
    setHosted(context.configured);
    setWorkspaces(context.workspaces);
    setWorkspaceId(selectedId);
    if(context.configured&&!selectedId){
      setDb({version:1,records:[],activities:[]});
      setSettings(defaultBusinessSettings);
      setTaskStatuses(["To do","In progress","Blocked","Completed"]);
      setError("");
      return;
    }
    const [records,preferences,statusResponse]=await Promise.all([
      api("GET",undefined,selectedId),
      settingsApi("GET",undefined,selectedId),
      workspaceFetch("/api/task-statuses",{cache:"no-store"},selectedId).then(async response=>{
        const data=await response.json();
        if(!response.ok)throw new Error(data.error||"Unable to load task statuses.");
        return data;
      })
    ]);
    setDb(records);
    setSettings(preferences);
    setTaskStatuses(statusResponse.statuses||["To do","In progress","Blocked","Completed"]);
    setError("");
  },[]);
  const refreshLock=useRef(false);
  const openedRecord=useRef("");
  const refresh=useCallback(async()=>{
    if(refreshLock.current)return;
    refreshLock.current=true;setRefreshing(true);setNotice("");
    try {await loadWorkspaceData(workspaceId);setNotice("Workspace updated.");}
    catch(e){setError("Unable to refresh. "+message(e));}
    finally{refreshLock.current=false;setRefreshing(false);}
  },[loadWorkspaceData,workspaceId]);
  const reload=useCallback(async()=>{
    setLoading(true);
    try {await loadWorkspaceData(workspaceId);} catch(e){setError(message(e));} finally{setLoading(false);}
  },[loadWorkspaceData,workspaceId]);
  useEffect(()=>{void reload();},[reload]);
  useEffect(()=>{
    if(!recordId||loading||openedRecord.current===recordId)return;
    const record=db.records.find(r=>r.id===recordId&&r.type===section);
    if(record){openedRecord.current=recordId;if(["clients","projects"].includes(record.type))setProfile(record);else if(section!=="tasks")setRecordView(record);}
  },[recordId,loading,db.records,section]);
  useEffect(()=>{if(!notice)return;const timer=window.setTimeout(()=>setNotice(""),3000);return ()=>window.clearTimeout(timer);},[notice]);
  const rows=db.records;
  const byType=(t:string)=>rows.filter(r=>r.type===t);
  const find=(id:string)=>rows.find(r=>r.id===id);
  const paid=(id:string)=>byType("payments").filter(r=>r.invoiceId===id).reduce((a,r)=>a+r.amount,0);
  const balance=(r:RecordType)=>Math.max(0,r.amount-paid(r.id));
  const status=(r:RecordType)=>r.type!=="invoices" ? r.status : balance(r)===0 ? "Paid" : paid(r.id)>0 ? (r.date && r.date<today() ? "Partially paid · Overdue" : "Partially paid") : r.date && r.date<today() ? "Overdue" : "Unpaid";
  const dashboard=useMemo(()=>dashboardCalculations.summarize(rows),[rows]);
  const revenue=dashboard.revenue;
  const outstanding=dashboard.outstanding;
  const label=navigation.find(n=>n.slug===section)?.label || "Dashboard";
  const href=(s:string)=>s==="dashboard" ? "/dashboard" : "/workspace/"+s;
  const visible=useMemo(()=>rows.filter(r=>r.type===section && (r.name+" "+r.detail+" "+(r.email || "")+" "+(r.phone || "")+" "+(r.assignee || "")).toLowerCase().includes(query.toLowerCase()) &&
    (section!=="tasks" || taskFilter==="All" || r.status===taskFilter || (taskFilter==="Overdue" && r.status!=="Completed" && !!r.date && r.date<today()))).slice().reverse(),[rows,section,query,taskFilter]);
  async function change(method:string,type:string,id:string,record?:unknown) {
    setBusy(true);setError("");
    try {setDb(await api(method,{type,id,record},workspaceId));return true;} catch(e){setError(message(e));return false;} finally{setBusy(false);}
  }
  async function saveTaskStatuses(statuses:string[]) {
    const response=await workspaceFetch("/api/task-statuses",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({statuses})},workspaceId);
    const data=await response.json();if(!response.ok)throw new Error(data.error||"Unable to save task statuses.");setTaskStatuses(data.statuses);
  }
  function closeEditor(didSave=false){setEditor(null);setError("");if(create)router.replace("/workspace/"+section+(didSave?"?saved=1":""),{scroll:false});}
  async function remove(r:RecordType) {
    if(window.confirm("Delete "+r.name+"?")) await change("DELETE",r.type,r.id);
  }
  function exportData() {
    const url=URL.createObjectURL(new Blob([JSON.stringify({...db,settings},null,2)],{type:"application/json"}));
    const a=document.createElement("a");a.href=url;a.download="clientflow-workspace.json";a.click();URL.revokeObjectURL(url);
  }
  async function savePreferences(value:BusinessSettings) {
    setSettings(await settingsApi("PATCH",value,workspaceId));
  }
  async function switchWorkspace(id:string) {
    selectWorkspace(id);
    setLoading(true);
    try {await loadWorkspaceData(id);} catch(e) {setError(message(e));} finally {setLoading(false);}
  }
  async function startWorkspace() {
    setBusy(true);
    try {
      const workspace=await createWorkspace(settings.name||"My business");
      await loadWorkspaceData(workspace.id);
    } catch(e) {setError(message(e));}
    finally {setBusy(false);}
  }
  function table(list:RecordType[],emptyType?:string) {
    if(!list.length) return <div className="live-empty"><h3>{emptyType ? "No "+emptyType+" yet" : "No records to show"}</h3><p>{emptyType ? "Add your first record to get started." : "New records will appear here."}</p>{emptyType && editable.includes(emptyType) && <button className="button primary" onClick={()=>setEditor({type:emptyType})}>Add {singular[emptyType]}</button>}</div>;
    return <div className="table-wrap record-table-wrap"><table className="compact-record-table"><thead><tr><th>Name</th><th>Details</th><th>Status</th><th>Date</th><th>Amount</th><th>Actions</th></tr></thead><tbody>{list.map(r=><tr key={r.id}>
      <td data-label="Name"><button className="record-open-link" onClick={()=>["clients","projects"].includes(r.type)?setProfile(r):setRecordView(r)}><strong>{r.name}</strong><span>Open record →</span></button></td><td data-label="Details">{find(r.clientId)?.name || find(r.projectId)?.name || find(r.invoiceId)?.name || r.email || r.phone || r.detail || "—"}</td><td data-label="Status"><span className="status-badge">{status(r)}</span>{r.type==="tasks" && <div className="live-subtitle">{r.priority || "Medium"} priority{r.assignee ? " · "+r.assignee : ""}</div>}{r.type==="projects" && <div className="live-subtitle">{r.progress || 0}% complete</div>}</td><td data-label="Date">{formatLocalDate(r.date,preferences)}{r.type==="tasks" && r.date && r.date<today() && r.status!=="Completed" && <div className="live-subtitle">Overdue</div>}</td><td data-label="Amount">{r.amount ? money(r.amount) : "—"}</td>
      <td data-label="Actions" className="record-actions"><button className="row-action" onClick={()=>setEditor({type:r.type,record:r})}>Edit</button>{r.type==="invoices" && <button className="row-action" onClick={()=>{setPrinting(r);requestAnimationFrame(()=>requestAnimationFrame(()=>window.print()));}}>Print</button>}<button className="row-action delete" disabled={busy} onClick={()=>void remove(r)}>Delete</button></td>
    </tr>)}</tbody></table></div>;
  }
  function chart() {
    const now=new Date();
    const months=Array.from({length:6},(_,i)=>{
      const d=new Date(now.getFullYear(),now.getMonth()-5+i,1);
      const prefix=d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0");
      return {label:d.toLocaleString("en",{month:"short"}),amount:byType("payments").filter(p=>p.date.startsWith(prefix)).reduce((a,p)=>a+p.amount,0)};
    });
    return <section className="panel"><div className="panel-heading"><div><h2>Payment overview</h2><p>Receipts over the last six months</p></div><span className="chart-period">6 months</span></div><PaymentTrend months={months}/>{!revenue&&<p className="chart-caption">Recorded payments will appear here.</p>}</section>;
  }
  const metrics=[
    {icon:"wallet",title:"Payments received",value:money(revenue),color:"purple",detail:"Recorded receipts"},
    {icon:"users",title:"Total clients",value:dashboard.clients,color:"mint",detail:"Client directory"},
    {icon:"folder",title:"Active projects",value:dashboard.activeProjects,color:"peach",detail:"In progress or planned"},
    {icon:"receipt",title:"Outstanding",value:money(outstanding),color:"blue",detail:"Unpaid invoice balances"}
  ];
  return <div className="workspace">
    <WorkspaceSidebar section={section} open={menu} close={()=>setMenu(false)} name={settings.name} logo={settings.logo} workspaces={workspaces} workspaceId={workspaceId} onWorkspaceChange={id=>void switchWorkspace(id)}/>
    <main className="workspace-main"><WorkspaceTopbar label={label} section={section} records={rows} activities={db.activities || []} onMenu={()=>setMenu(true)} onRefresh={()=>void refresh()} refreshing={refreshing}/>
      <div className="workspace-content live-content">
        {notice && <div className="workspace-notice" role="status">{notice}</div>}
        {error && <div className="live-error" role="alert">{error} <button className="row-action" onClick={()=>void reload()}>Reload</button></div>}
        {loading ? <div className="workspace-skeleton" role="status" aria-label="Loading workspace"><div/><div/><div/></div> : section==="dashboard" ? <>
          <div className="page-heading dashboard-heading"><div><div className="eyebrow plain">WORKSPACE OVERVIEW</div><h1>Business overview</h1><p>Track your clients, projects and payments in one place.</p></div><div className="heading-actions"><button className="button primary" onClick={()=>setEditor({type:"clients"})}><Icon name="plus" size={18}/> Add client</button></div></div>
          {hosted&&workspaces.length===0&&!loading&&<div className="live-welcome"><h2>Create your workspace</h2><p>A workspace is needed before business records can be stored.</p><button className="button primary" disabled={busy} onClick={()=>void startWorkspace()}>{busy?"Creating…":"Create workspace"}</button></div>}
          {!rows.length && !hosted && <div className="live-welcome"><h2>Welcome to ClientFlow</h2><p>Add a client to begin your first project. Records are saved in your local workspace.</p></div>}
          <div className="metric-grid">{metrics.map(metric=><div className="metric-card" key={metric.title}>
            <div className="metric-card-top"><span className={"metric-icon "+metric.color}><Icon name={metric.icon}/></span><span className="metric-detail">{metric.detail}</span></div>
            <span className="metric-label">{metric.title}</span><strong>{metric.value}</strong>
          </div>)}</div>
          <div className="dashboard-grid">{chart()}<section className="panel"><div className="panel-heading"><h2>Upcoming tasks</h2><Link href={href("tasks")} className="small-link">View all</Link></div>
            {byType("tasks").filter(r=>r.status!=="Completed").sort((a,b)=>a.date.localeCompare(b.date)).slice(0,5).map(r=><label className="task-row" key={r.id}><input type="checkbox" disabled={busy} onChange={()=>void change("PATCH","tasks",r.id,{status:"Completed"})}/><span><strong>{r.name}</strong><small>{r.date || "No due date"}</small></span></label>)}
            {!byType("tasks").filter(r=>r.status!=="Completed").length && <div className="dashboard-empty-tasks">
              <span className="empty-task-icon"><Icon name="check" size={22}/></span>
              <strong>No open tasks</strong><p>Upcoming work will appear here.</p>
              <button className="small-link" onClick={()=>setEditor({type:"tasks"})}><Icon name="plus" size={15}/> Add a task</button>
            </div>}
          </section></div>
          <section className="panel live-section"><div className="panel-heading"><h2>Recent projects</h2><Link href={href("projects")} className="small-link">View projects →</Link></div>{table(byType("projects").slice(-5).reverse(),"projects")}</section>
          <section className="panel live-section"><div className="panel-heading"><h2>Recent payments</h2><Link href={href("payments")} className="small-link">View payments →</Link></div>{table(byType("payments").slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,5))}</section>
          <section className="panel live-section"><div className="panel-heading"><h2>Recent activity</h2></div>
            {db.activities?.length ? <div>{db.activities.slice(-8).reverse().map(a=><div className="task-row" key={a.id}><span><strong>{a.action} {singular[a.type] || a.type} · {a.name}</strong><small>{new Date(a.at).toLocaleString()}</small></span></div>)}</div> : <p className="empty">Activity will appear as records change.</p>}
          </section>
        </> : section==="tasks" ? <TaskWorkspace tasks={byType("tasks")} projects={byType("projects")} statuses={taskStatuses} preferences={preferences} recordId={recordId} busy={busy} onAdd={()=>setEditor({type:"tasks"})} onEdit={task=>setEditor({type:"tasks",record:task as unknown as RecordType})} onChange={async(task,patch)=>{await change("PATCH","tasks",task.id,patch);}} onStatuses={saveTaskStatuses} onCreateSubtask={parent=>setEditor({type:"tasks",parentTaskId:parent.id})}/> : editable.includes(section) ? <>
          <div className="page-heading"><div><div className="eyebrow plain">WORKSPACE</div><h1>{label}</h1><p>{descriptions[section]}</p></div><button className="button primary" onClick={()=>setEditor({type:section})}><Icon name="plus" size={18}/> Add {singular[section]}</button></div>
          <section className="panel"><div className="panel-heading live-toolbar"><h2>{label}</h2><input className="live-search" aria-label="Search records" placeholder="Search records…" value={query} onChange={e=>setQuery(e.target.value)}/>{section==="tasks" && <select className="live-search" aria-label="Filter tasks by status" value={taskFilter} onChange={e=>setTaskFilter(e.target.value)}>{["All","To do","In progress","Completed","Overdue"].map(s=><option key={s}>{s}</option>)}</select>}</div>{table(visible,query || (section==="tasks" && taskFilter!=="All") ? undefined : section)}</section>
        </> : section==="work-overview" || section==="upcoming" || section==="finance-overview" ? <WorkspaceOverviews section={section} records={rows}/>
          : section==="reports" ? <BusinessReports records={rows}/>
          : section==="calendar" ? <><div className="page-heading"><div><h1>Calendar</h1><p>Scheduled projects and tasks.</p></div><button className="button primary" onClick={()=>setEditor({type:"tasks"})}>Add task</button></div><section className="panel">{table(rows.filter(r=>["tasks","projects"].includes(r.type)&&r.date).sort((a,b)=>a.date.localeCompare(b.date)))}</section></>
          : section==="activity" ? <><div className="page-heading"><div><div className="eyebrow plain">BUSINESS INSIGHTS</div><h1>Activity</h1><p>Recent changes recorded in this workspace.</p></div></div><section className="panel activity-list">{db.activities?.length?db.activities.slice().reverse().map(a=><div className="activity-entry" key={a.id}><span className="activity-icon"><Icon name="clock"/></span><div><strong>{a.action} {singular[a.type] || a.type} · {a.name}</strong><small>{formatLocalDate(a.at,preferences)}</small></div></div>):<div className="live-empty"><h3>No activity yet</h3><p>Changes to business records will appear here.</p></div>}</section></>
          : section==="settings" ? <><div className="page-heading"><div><div className="eyebrow plain">WORKSPACE</div><h1>Business settings</h1><p>Manage your business profile and invoice defaults.</p></div></div><BusinessSettingsForm settings={settings} onSave={savePreferences} onExport={exportData} hosted={hosted}/></>
          : section==="subscription" ? <PlanComparison settings={settings} onSave={savePreferences}/>
          : <section className="panel placeholder-panel"><h2>{label} is planned</h2><p>This module is part of a future development phase.</p></section>}
      </div>
    </main>
    {editor && !loading && <RecordEditor type={editor.type} record={editor.record} rows={rows} busy={busy} error={error} defaultTaxRateBps={settings.defaultTaxRateBps} taskStatuses={taskStatuses} parentTaskId={editor.parentTaskId} onClose={()=>closeEditor()} onSave={async record=>{const ok=await change(editor.record?"PATCH":"POST",editor.type,editor.record?.id || "",record);if(ok){closeEditor(true);setNotice("Record saved.");}}}/>}
    {profile && <div className="modal-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setProfile(null);}}>
      <section className="modal live-modal" role="dialog" aria-modal="true" aria-labelledby="profile-title">
        <div className="panel-heading"><h2 id="profile-title">{profile.name}</h2><button className="icon-button" aria-label="Close profile" onClick={()=>setProfile(null)}><Icon name="close"/></button></div>
        {profile.type==="clients" ? <><p>{[profile.email,profile.phone,profile.detail].filter(Boolean).join(" · ") || "No contact details yet."}</p>{profile.notes && <p>{profile.notes}</p>}</> : <><p>Client: {find(profile.clientId)?.name || "—"}</p><p>Progress: {profile.progress || 0}% · {profile.status}</p><p>{profile.detail}</p></>}
        {(()=>{
          const projects=profile.type==="clients" ? byType("projects").filter(r=>r.clientId===profile.id) : [profile];
          const invoices=byType("invoices").filter(r=>profile.type==="clients" ? r.clientId===profile.id : r.projectId===profile.id);
          const payments=byType("payments").filter(r=>invoices.some(i=>i.id===r.invoiceId));
          const tasks=byType("tasks").filter(r=>projects.some(p=>p.id===r.projectId));
          const activity=(db.activities || []).filter(a=>profile.type==="clients" ? a.clientId===profile.id || a.recordId===profile.id : a.projectId===profile.id).slice(-10).reverse();
          return <div className="live-section">{[["Projects",projects],["Invoices",invoices],["Payments",payments],["Tasks",tasks]].map(([heading,list])=><div key={String(heading)} className="live-section"><h3>{String(heading)}</h3>{(list as RecordType[]).length ? <ul>{(list as RecordType[]).map(r=><li key={r.id}>{r.name}{r.type==="invoices" ? " · "+status(r)+" · "+money(balance(r))+" due" : r.type==="payments" ? " · "+money(r.amount) : ""}</li>)}</ul> : <p className="live-subtitle">No linked records.</p>}</div>)}
            <div className="live-section"><h3>Recent activity</h3>{activity.length ? <ul>{activity.map(a=><li key={a.id}>{a.action} {a.name} · {new Date(a.at).toLocaleString()}</li>)}</ul> : <p className="live-subtitle">No activity recorded yet.</p>}</div>
          </div>;
        })()}
        <div className="modal-actions"><button className="button secondary" onClick={()=>setProfile(null)}>Close</button><button className="button primary" onClick={()=>{setEditor({type:profile.type,record:profile});setProfile(null);}}>Edit profile</button></div>
      </section>
    </div>}
    {recordView && <div className="modal-overlay record-view-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)setRecordView(null);}}>
      <section className="modal live-modal record-view-modal" role="dialog" aria-modal="true" aria-labelledby="record-view-title">
        <header className="record-view-header"><div><span className="eyebrow plain">{singular[recordView.type]||recordView.type} record</span><h2 id="record-view-title">{recordView.name}</h2><span className="status-badge">{status(recordView)}</span></div><button className="icon-button" aria-label="Close record" onClick={()=>setRecordView(null)}><Icon name="close"/></button></header>
        <div className="record-summary-grid">
          <article><span>{recordView.type==="invoices"?"Invoice total":recordView.type==="payments"?"Payment amount":recordView.type==="expenses"?"Expense amount":"Amount"}</span><strong>{recordView.amount?money(recordView.amount):"—"}</strong></article>
          <article><span>{recordView.type==="invoices"?"Paid so far":"Date"}</span><strong>{recordView.type==="invoices"?money(paid(recordView.id)):formatLocalDate(recordView.date,preferences)}</strong></article>
          <article><span>{recordView.type==="invoices"?"Balance due":recordView.type==="projects"?"Progress":"Due date"}</span><strong>{recordView.type==="invoices"?money(balance(recordView)):recordView.type==="projects"?(recordView.progress||0)+"%":recordView.date?formatLocalDate(recordView.date,preferences):"—"}</strong></article>
        </div>
        <div className="record-view-columns"><div className="record-view-main">
          <section className="record-view-card"><h3>{recordView.type==="invoices"||recordView.type==="quotations"?"Line items":"Record details"}</h3>
            {recordView.items?.length ? <div className="record-line-items">{recordView.items.map((item,i)=><div key={i}><span>{item.description}</span><strong>{money(item.amount)}</strong></div>)}</div> : <p className="record-view-description">{recordView.detail||"No additional details have been added."}</p>}
            {recordView.type==="invoices"||recordView.type==="quotations" ? <div className="record-totals"><div><span>Subtotal</span><strong>{money(recordView.subtotal??recordView.amount)}</strong></div>{!!recordView.taxAmount&&<div><span>Tax</span><strong>{money(recordView.taxAmount)}</strong></div>}<div><span>Total</span><strong>{money(recordView.amount)}</strong></div></div>:null}
          </section>
          {recordView.type==="invoices"&&<section className="record-view-card"><h3>Payments</h3>{byType("payments").filter(p=>p.invoiceId===recordView.id).sort((a,b)=>b.date.localeCompare(a.date)).map(p=><div className="record-related-row" key={p.id}><div><strong>{p.name}</strong><small>{formatLocalDate(p.date,preferences)}{p.paymentReference?" · "+p.paymentReference:""}</small></div><strong>{money(p.amount)}</strong></div>)}{!byType("payments").some(p=>p.invoiceId===recordView.id)&&<p className="record-view-muted">No payments recorded yet.</p>}</section>}
          {!!recordView.notes&&<section className="record-view-card"><h3>Notes</h3><p className="record-view-description">{recordView.notes}</p></section>}
          <section className="record-view-card"><h3>Recent activity</h3>{(db.activities||[]).filter(a=>a.recordId===recordView.id).slice(-8).reverse().map(a=><div className="record-related-row" key={a.id}><span>{a.action} {singular[a.type]||a.type}</span><small>{new Date(a.at).toLocaleString()}</small></div>)}{!(db.activities||[]).some(a=>a.recordId===recordView.id)&&<p className="record-view-muted">No activity recorded yet.</p>}</section>
        </div><aside className="record-view-side"><section className="record-view-card"><h3>Related records</h3>{recordView.clientId&&<div className="record-related-row"><span>Client</span><strong>{find(recordView.clientId)?.name||"—"}</strong></div>}{recordView.projectId&&<div className="record-related-row"><span>Project</span><strong>{find(recordView.projectId)?.name||"—"}</strong></div>}{recordView.invoiceId&&<div className="record-related-row"><span>Invoice</span><strong>{find(recordView.invoiceId)?.name||"—"}</strong></div>}{recordView.email&&<div className="record-related-row"><span>Email</span><strong>{recordView.email}</strong></div>}{recordView.phone&&<div className="record-related-row"><span>Phone</span><strong>{recordView.phone}</strong></div>}{!recordView.clientId&&!recordView.projectId&&!recordView.invoiceId&&!recordView.email&&!recordView.phone&&<p className="record-view-muted">No linked records.</p>}</section>
          <section className="record-view-card"><h3>Dates</h3><div className="record-related-row"><span>Created</span><strong>{recordView.createdAt?formatLocalDate(recordView.createdAt,preferences):"—"}</strong></div><div className="record-related-row"><span>{recordView.type==="invoices"?"Due date":"Date"}</span><strong>{recordView.date?formatLocalDate(recordView.date,preferences):"—"}</strong></div></section></aside></div>
        <footer className="record-view-actions"><button className="button secondary" onClick={()=>setRecordView(null)}>Close</button><button className="button primary" onClick={()=>{setEditor({type:recordView.type,record:recordView});setRecordView(null);}}>Edit {singular[recordView.type]||"record"}</button>{recordView.type==="invoices"&&<button className="button secondary" onClick={()=>{setPrinting(recordView);requestAnimationFrame(()=>requestAnimationFrame(()=>window.print()));}}>Print invoice</button>}</footer>
      </section>
    </div>}
    {printing && <div className="print-invoice">
      {settings.logo && <img className="invoice-logo" src={settings.logo} alt="Business logo"/>}
      <h1>{settings.name} · Invoice</h1>
      <p>{[settings.email,settings.phone,settings.address].filter(Boolean).join(" · ")}</p>
      <h2>{printing.name}</h2><p>Client: {find(printing.clientId)?.name || "—"}</p><p>Due: {printing.date}</p>
      <table><thead><tr><th>Description</th><th>Amount</th></tr></thead><tbody>
        {(printing.items?.length ? printing.items : [{description:printing.detail || "Services",amount:printing.subtotal ?? printing.amount}]).map((item,i)=><tr key={i}><td>{item.description}</td><td>{money(item.amount)}</td></tr>)}
      </tbody></table>
      <p>Subtotal: {money(printing.subtotal ?? printing.amount)}</p>
      {!!printing.taxAmount && <p>Tax ({(printing.taxRateBps || 0)/100}%): {money(printing.taxAmount)}</p>}
      <p>Total: {money(printing.amount)}</p><p>Paid: {money(paid(printing.id))}</p><p>Balance: {money(balance(printing))}</p>
    </div>}
  </div>;
}
