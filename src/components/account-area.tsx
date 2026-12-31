"use client";
import Link from "next/link";
import {useCallback,useEffect,useState,type FormEvent} from "react";
import {Icon} from "./icons";
import {ThemeSelect} from "./theme";
import {WorkspaceSidebar,WorkspaceTopbar} from "./workspace-chrome";
import {notificationItems,type Activity,type SearchRecord} from "@/lib/workspace-discovery.cjs";
import {defaultPreferences,readPreferences,writePreferences,formatLocalDate,type LocalPreferences} from "@/lib/local-preferences";
import {defaultBusinessSettings,type BusinessSettings} from "@/lib/business-settings";
import {pageInfo} from "@/lib/navigation-model";
import {workspaceFetch} from "@/lib/workspace-client";

export function SiteFooter(){
  return <footer className="site-footer shared-footer"><span>© {new Date().getFullYear()} ClientFlow · v0.1.0</span><nav aria-label="Information"><Link href="/terms">Terms and conditions</Link><Link href="/privacy">Privacy policy</Link><Link href="/help">Help and support</Link></nav></footer>;
}
export function AccountArea({section}:{section:string}){
  const [prefs,setPrefs]=useState<LocalPreferences>(defaultPreferences);
  const [draft,setDraft]=useState<LocalPreferences>(defaultPreferences);
  const [editing,setEditing]=useState(false);
  const [saved,setSaved]=useState("");
  const [error,setError]=useState("");
  const [items,setItems]=useState<ReturnType<typeof notificationItems>>([]);
  const [read,setRead]=useState<string[]>([]);
  const [records,setRecords]=useState<SearchRecord[]>([]);
  const [activities,setActivities]=useState<Activity[]>([]);
  const [business,setBusiness]=useState<BusinessSettings>(defaultBusinessSettings);
  const [menu,setMenu]=useState(false);
  const [refreshing,setRefreshing]=useState(false);
  const load=useCallback(async()=>{
    setRefreshing(true);
    try{
      const [r,s]=await Promise.all([workspaceFetch("/api/records",{cache:"no-store"}),workspaceFetch("/api/settings",{cache:"no-store"})]);
      if(!r.ok||!s.ok)throw new Error("Unable to load workspace information.");
      const data=await r.json();setRecords(data.records);setActivities(data.activities||[]);setItems(notificationItems(data.activities||[],data.records));setBusiness(await s.json());
    }catch(error){setError(error instanceof Error?error.message:"Unable to load workspace information.");}finally{setRefreshing(false);}
  },[]);
  useEffect(()=>{
    const p=readPreferences();setPrefs(p);setDraft(p);
    try{setRead(JSON.parse(localStorage.getItem("clientflow-read")||"[]"));}catch{}
    void load();
  },[load]);
  function save(e:FormEvent){e.preventDefault();try{writePreferences(draft);setPrefs(draft);setEditing(false);setSaved("Changes saved in this browser.");setError("");}catch{setError("Unable to save browser preferences.");}}
  function cancel(){setDraft(prefs);setEditing(false);setError("");setSaved("");}
  function mark(ids:string[]){const next=Array.from(new Set([...read,...ids]));setRead(next);localStorage.setItem("clientflow-read",JSON.stringify(next));}
  function image(file?:File){
    if(!file)return;
    if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>500000){setError("Choose a PNG, JPEG or WebP image under 500 KB.");return;}
    const reader=new FileReader();reader.onload=()=>{setDraft(p=>({...p,avatar:String(reader.result)}));setError("");};reader.onerror=()=>setError("Unable to read image.");reader.readAsDataURL(file);
  }
  const id="account/"+section;
  const title=pageInfo(id).label;
  return <div className="workspace">
    <WorkspaceSidebar section={id} open={menu} close={()=>setMenu(false)} name={business.name} logo={business.logo}/>
    <main className="workspace-main"><WorkspaceTopbar label={title} section={id} records={records} activities={activities} onMenu={()=>setMenu(true)} onRefresh={()=>void load()} refreshing={refreshing}/>
      <div className="workspace-content account-content-v3">
        <div className="page-heading"><div><div className="eyebrow plain">ACCOUNT SETTINGS</div><h1>{title}</h1><p>{section==="profile"?"Manage your browser-local profile.":section==="preferences"?"Personalise how ClientFlow appears and displays dates.":section==="notifications"?"Review recorded activity and control notification preferences.":"Review local data storage and export options."}</p></div></div>
        {error&&<p className="live-error" role="alert">{error}</p>}{saved&&<p className="workspace-notice" role="status">{saved}</p>}
        {section==="profile"?<>
          <section className="panel profile-summary"><span className="large-avatar">{prefs.avatar?<img src={prefs.avatar} alt="Profile picture"/>:prefs.name.slice(0,1).toUpperCase()}</span><div><h2>{prefs.name}</h2><p>{prefs.email||"Browser-local profile"}</p><small>Stored in this browser</small></div>
            {!editing&&<button className="button secondary" onClick={()=>{setDraft(prefs);setEditing(true);setSaved("");}}>Edit profile</button>}</section>
          <section className="panel account-section"><h2>Personal information</h2><p>Profile details are displayed in your workspace.</p>
            {editing?<form className="settings-form" onSubmit={save}>
              <label>Profile picture<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>image(e.target.files?.[0])}/></label>
              {draft.avatar&&<button type="button" className="button secondary" onClick={()=>setDraft(p=>({...p,avatar:""}))}>Remove picture</button>}
              <label>Full name<input required maxLength={100} value={draft.name} onChange={e=>setDraft(p=>({...p,name:e.target.value}))}/></label>
              <label>Email address<input type="email" maxLength={254} value={draft.email} onChange={e=>setDraft(p=>({...p,email:e.target.value}))}/></label>
              <label>Phone number<input type="tel" maxLength={60} value={draft.phone} onChange={e=>setDraft(p=>({...p,phone:e.target.value}))}/></label>
              <div className="modal-actions"><button type="button" className="button secondary" onClick={cancel}>Cancel</button><button className="button primary">Save changes</button></div>
            </form>:<dl className="detail-list">{[["Full name",prefs.name],["Email address",prefs.email],["Phone number",prefs.phone]].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v||"Not provided"}</dd></div>)}</dl>}
          </section>
        </>:section==="preferences"?<form onSubmit={save} className="account-sections">
          <section className="panel account-section" id="appearance"><h2>Appearance</h2><p>Theme changes apply immediately across ClientFlow.</p><ThemeSelect/></section>
          <section className="panel account-section"><h2>Display preferences</h2><p>Choose how dates and times are displayed.</p><div className="settings-form">
            <label>Time zone<select value={draft.timeZone} onChange={e=>setDraft(p=>({...p,timeZone:e.target.value}))}>{Array.from(new Set(["UTC",Intl.DateTimeFormat().resolvedOptions().timeZone,"Africa/Lagos","Europe/London","America/New_York","America/Los_Angeles","Asia/Dubai"])).map(z=><option key={z}>{z}</option>)}</select></label>
            <label>Date format<select value={draft.dateFormat} onChange={e=>setDraft(p=>({...p,dateFormat:e.target.value}))}>{["DD/MM/YYYY","MM/DD/YYYY","YYYY-MM-DD"].map(v=><option key={v}>{v}</option>)}</select></label>
            <p className="live-subtitle">Interface language is English.</p><button className="button primary">Save preferences</button>
          </div></section>
        </form>:section==="notifications"?<div className="account-sections">
          <section className="panel account-section"><h2>Notification preferences</h2><form className="settings-form" onSubmit={save}>
            <label className="inline-check"><input type="checkbox" checked={draft.notifications} onChange={e=>setDraft(p=>({...p,notifications:e.target.checked}))}/> Show workspace notification indicators</label>
            <button className="button primary">Save preferences</button></form></section>
          <section className="panel"><div className="panel-heading"><h2>Notification history</h2><button className="text-action" disabled={!items.some(n=>!read.includes(n.id))} onClick={()=>mark(items.map(n=>n.id))}>Mark all read</button></div>
            {items.length?items.map(n=><div className="notification-item" key={n.id}><Link href={n.href} onClick={()=>mark([n.id])}><strong>{!read.includes(n.id)&&"● "}{n.title}</strong><small>{n.description} · {formatLocalDate(n.at,prefs)}</small></Link>{!read.includes(n.id)&&<button className="text-action" onClick={()=>mark([n.id])}>Mark read</button>}</div>):<p className="empty">No activity or deadlines to show yet.</p>}
          </section>
        </div>:<section className="panel account-section"><h2>Workspace data</h2><p>Business records are stored in the active workspace. Profile preferences are saved in this browser.</p>
          <Link className="button secondary" href="/workspace/settings">Open workspace export settings <Icon name="arrow" size={16}/></Link>
          <h2 className="live-section">Account services</h2><p>Hosted account management and account deletion are unavailable in this local version.</p>
          <Link className="small-link" href="/privacy">Read the privacy policy draft</Link>
        </section>}
      </div>
    </main>
  </div>;
}
