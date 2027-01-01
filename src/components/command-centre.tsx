"use client";
import Link from "next/link";
import {useMemo,useRef,useState,type RefObject} from "react";
import {Icon} from "./icons";
import {allPageIds,pageInfo,createTypes,createLabels,createHref} from "@/lib/navigation-model";
import {sectionHref,type SearchRecord} from "@/lib/workspace-discovery.cjs";
import {useDialogFocus} from "./dialog-focus";
import {matchesCommand} from "@/lib/command-matching.cjs";

export function CommandCentre({records,close,recent}:{records:SearchRecord[];close:()=>void;recent:string[]}) {
  const [query,setQuery]=useState("");
  const root=useRef<HTMLElement>(null);
  useDialogFocus(true,root);
  const groups=useMemo(()=>{
    const q=query.trim().toLowerCase();
    const pages=allPageIds.filter(id=>matchesCommand(pageInfo(id).label,q));
    const actions=createTypes.filter(t=>matchesCommand("New "+createLabels[t]+" Create "+createLabels[t],q));
    const result: {title:string;links:{label:string;detail:string;href:string;icon:string}[]}[]=[];
    if(!q&&recent.length)result.push({title:"Recent pages",links:recent.filter(id=>allPageIds.includes(id)).slice(0,4).map(id=>({...pageInfo(id),detail:"Page"}))});
    if(pages.length)result.push({title:"Pages",links:pages.slice(0,q?12:6).map(id=>({...pageInfo(id),detail:"Page"}))});
    if(actions.length)result.push({title:"Quick create",links:actions.map(t=>({label:"New "+createLabels[t],detail:"Create record",href:createHref(t),icon:"plus"}))});
    if(q)for(const type of ["clients","projects","tasks","invoices","quotations","payments","expenses"]){
      const found=records.filter(r=>r.type===type&&matchesCommand(r.name+" "+r.detail+" "+(r.email||""),q)).slice(0,8);
      if(found.length)result.push({title:pageInfo(type).label,links:found.map(r=>({label:r.name,detail:r.status||r.detail||"Record",href:sectionHref(type)+"?record="+encodeURIComponent(r.id),icon:pageInfo(type).icon}))});
    }
    return result;
  },[query,records,recent]);
  function move(e:React.KeyboardEvent){
    if(e.key!=="ArrowDown"&&e.key!=="ArrowUp")return;
    e.preventDefault();
    const links=Array.from(root.current?.querySelectorAll<HTMLAnchorElement>(".command-link")||[]);
    if(!links.length)return;
    const i=links.indexOf(document.activeElement as HTMLAnchorElement);
    const next=i<0?(e.key==="ArrowDown"?0:links.length-1):(i+(e.key==="ArrowDown"?1:-1)+links.length)%links.length;
    links[next].focus();
  }
  return <div className="search-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)close();}}>
    <section ref={root} className="search-dialog command-dialog" role="dialog" aria-modal="true" aria-label="Command centre" onKeyDown={move}>
      <div className="search-entry"><Icon name="search"/><input value={query} aria-label="Search commands and records" placeholder="Search pages, records or actions…" onChange={e=>setQuery(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){const first=root.current?.querySelector<HTMLAnchorElement>(".command-link");if(first){e.preventDefault();first.click();}}}}/>
        <button className="icon-button" onClick={close} aria-label="Close command centre"><Icon name="close"/></button></div>
      <div className="search-results">{groups.length?groups.map(g=><div key={g.title}><h3>{g.title}</h3>{g.links.map(l=><Link className="command-link" href={l.href} key={l.href} onClick={close}><Icon name={l.icon} size={18}/><span><strong>{l.label}</strong><small>{l.detail}</small></span></Link>)}</div>):<p>No matching pages, actions or records. Try another search.</p>}</div>
      <div className="command-hint">↑ ↓ Navigate <span>Enter Open</span><span>Esc Close</span></div>
    </section>
  </div>;
}

