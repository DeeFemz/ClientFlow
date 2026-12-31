"use client";

import { useState, type FormEvent } from "react";
import type { BusinessSettings } from "@/lib/business-settings";
import {Icon} from "./icons";
import Link from "next/link";
import { workspaceFetch } from "@/lib/workspace-client";

export async function settingsApi(method="GET",body?:BusinessSettings,workspaceId?:string):Promise<BusinessSettings> {
  const response=await workspaceFetch("/api/settings",{method,cache:"no-store",headers:{"Content-Type":"application/json"},...(body?{body:JSON.stringify(body)}:{})},workspaceId);
  const data=await response.json();
  if (!response.ok) throw new Error(data.error || "Unable to save settings.");
  return data;
}

export function BusinessSettingsForm({settings,onSave,onExport,hosted}:{settings:BusinessSettings;onSave:(s:BusinessSettings)=>Promise<void>;onExport:()=>void;hosted:boolean}) {
  const [logo,setLogo]=useState(settings.logo);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [busy,setBusy]=useState(false);
  async function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();setError("");setNotice("");setBusy(true);
    const f=new FormData(e.currentTarget);
    try {
      await onSave({...settings,name:String(f.get("name") || ""),email:String(f.get("email") || ""),phone:String(f.get("phone") || ""),
        address:String(f.get("address") || ""),logo,currency:"NGN",defaultTaxRateBps:Math.round(Number(f.get("tax") || 0)*100)});
      setNotice("Business settings saved.");
    } catch(err){setError(err instanceof Error?err.message:"Unable to save settings.");} finally{setBusy(false);}
  }
  async function choose(file?:File) {
    if (!file) return;
    setError("");setNotice("");
    if (!["image/png","image/jpeg","image/webp"].includes(file.type) || file.size>500000) {setError("Choose a PNG, JPEG or WebP logo under 500 KB.");return;}
    const reader=new FileReader();
    reader.onload=()=>setLogo(String(reader.result || ""));
    reader.onerror=()=>setError("Unable to read the logo.");
    reader.readAsDataURL(file);
  }
  return <div className="workspace-settings-v3">
    <section className="panel workspace-summary"><span className="workspace-summary-logo">{settings.logo?<img src={settings.logo} alt="Business logo"/>:<Icon name="folder" size={25}/>}</span>
      <div><div className="eyebrow plain">{hosted?"HOSTED BUSINESS WORKSPACE":"LOCAL BUSINESS WORKSPACE"}</div><h2>{settings.name}</h2><p>{[settings.email,settings.phone].filter(Boolean).join(" · ")||"Add business contact details below."}</p></div>
      <Link className="button secondary" href="/workspace/subscription">View subscription</Link>
    </section>
    <div className="settings-layout">
    <section className="panel"><h2>Business profile</h2><p className="live-subtitle">Details used in your workspace and printed invoices.</p>
      <form className="settings-form" onSubmit={submit}>
        <label>Business name<input name="name" required maxLength={160} defaultValue={settings.name}/></label>
        <div className="settings-fields"><label>Email<input name="email" type="email" maxLength={254} defaultValue={settings.email}/></label>
          <label>Phone<input name="phone" type="tel" maxLength={60} defaultValue={settings.phone}/></label></div>
        <label>Business address<textarea name="address" maxLength={1000} defaultValue={settings.address}/></label>
        <label>Business logo<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>void choose(e.target.files?.[0])}/></label>
        {logo && <div className="logo-preview"><img src={logo} alt="Business logo preview"/><button type="button" className="row-action" onClick={()=>setLogo("")}>Remove logo</button></div>}
        <label>Default tax rate (%)<input name="tax" type="number" min="0" max="100" step="0.01" defaultValue={settings.defaultTaxRateBps/100}/></label>
        <p className="live-subtitle">Currency · NGN (Nigerian naira). Existing records retain their recorded amounts.</p>
        {error && <p className="live-error" role="alert">{error}</p>}{notice && <p role="status">{notice}</p>}
        <button className="button primary" disabled={busy} type="submit">{busy?"Saving…":"Save settings"}</button>
      </form>
    </section>
    <div className="account-sections"><section className="panel"><h2>Workspace details</h2><dl className="detail-list"><div><dt>Storage</dt><dd>{hosted?"Hosted workspace":"Local JSON workspace"}</dd></div><div><dt>Currency</dt><dd>NGN</dd></div><div><dt>Plan preference</dt><dd>{settings.preferredPlan}</dd></div></dl></section>
    <section className="panel"><h2>Workspace data</h2><p className="live-subtitle">Download a copy of the current records and settings.</p><button className="button secondary live-section" onClick={onExport}>Export JSON</button></section></div>
  </div></div>;
}
