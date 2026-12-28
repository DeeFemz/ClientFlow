"use client";
import { useState } from "react";
import plans from "@/lib/plans.json";
import type { BusinessSettings } from "@/lib/business-settings";

export function PlanComparison({settings,onSave}:{settings:BusinessSettings;onSave:(s:BusinessSettings)=>Promise<void>}) {
  const [plan,setPlan]=useState(settings.preferredPlan);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  async function save() {
    setBusy(true);setMessage("");
    try {await onSave({...settings,preferredPlan:plan});setMessage("Plan preference saved. No subscription or payment was started.");}
    catch(e){setMessage(e instanceof Error?e.message:"Unable to save preference.");} finally{setBusy(false);}
  }
  return <>
    <div className="page-heading"><div><div className="eyebrow plain">WORKSPACE</div><h1>Subscription plans</h1><p>Compare the proposed plans and save a preference.</p></div></div>
    <section className="panel"><p className="live-subtitle">Billing is not connected. Paid-plan currency, features and usage limits need approval before subscriptions can start.</p>
      <div className="plan-grid">{plans.map(p=><label className="plan-option" key={p.id}>
        <input type="radio" name="plan" value={p.id} checked={plan===p.id} onChange={()=>setPlan(p.id as BusinessSettings["preferredPlan"])}/>
        <strong>{p.name}</strong><span>{p.currency ? "$"+p.monthlyPrice : p.monthlyPrice+" / month"}</span>
        <small>{p.currency ? "Per month" : "Currency to confirm"}</small>
      </label>)}</div>
      <button className="button primary" disabled={busy} onClick={()=>void save()}>{busy?"Saving…":"Save plan preference"}</button>
      {message && <p role="status" className="live-section">{message}</p>}
    </section>
    <section className="panel live-section"><h2>Billing history</h2><p className="empty">No billing provider is connected. Charges, renewals and expiration dates are unavailable.</p></section>
  </>;
}
