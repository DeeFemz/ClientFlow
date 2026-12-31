"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {Brand,Icon} from "./icons";
import {ThemeSelect} from "./theme";
import {CommandCentre} from "./command-centre";
import {useDialogFocus} from "./dialog-focus";
import {menuGroups,pageInfo,createTypes,createLabels,createHref,allPageIds} from "@/lib/navigation-model";
import {defaultPreferences,readPreferences,formatLocalDate} from "@/lib/local-preferences";
import {notificationItems,type Activity,type SearchRecord} from "@/lib/workspace-discovery.cjs";
import {SignOutButton} from "./sign-out-button";
export {notificationItems,type Activity,type SearchRecord} from "@/lib/workspace-discovery.cjs";
export const accountLinks=[["My profile","/account/profile"],["Account preferences","/account/preferences"],["Notifications","/account/notifications"],["Data and privacy","/account/privacy"],["Help and support","/help"],["Terms and conditions","/terms"],["Privacy policy","/privacy"]];

function readList(key:string):string[]{try {const v=JSON.parse(localStorage.getItem(key)||"[]");return Array.isArray(v)?v.filter(x=>typeof x==="string"):[];}catch{return [];}}
function usePersonalNavigation(section:string){
  const [favorites,setFavorites]=useState<string[]>([]);
  const [recent,setRecent]=useState<string[]>([]);
  useEffect(()=>{
    const sync=()=>{setFavorites(readList("clientflow-favorites"));setRecent(readList("clientflow-recent"));};
    if(allPageIds.includes(section)){
      const next=[section,...readList("clientflow-recent").filter(x=>x!==section)].slice(0,8);
      localStorage.setItem("clientflow-recent",JSON.stringify(next));
    }
    sync();window.addEventListener("storage",sync);window.addEventListener("clientflow-navigation",sync);
    return ()=>{window.removeEventListener("storage",sync);window.removeEventListener("clientflow-navigation",sync);};
  },[section]);
  function toggle(){const next=favorites.includes(section)?favorites.filter(x=>x!==section):[...favorites,section];localStorage.setItem("clientflow-favorites",JSON.stringify(next));window.dispatchEvent(new Event("clientflow-navigation"));}
  return {favorites,recent,toggle};
}

export function WorkspaceSidebar({section,open,close,name,logo,workspaces,workspaceId,onWorkspaceChange}:{section:string;open:boolean;close:()=>void;name:string;logo?:string;workspaces?:{id:string;name:string;role:string}[];workspaceId?:string;onWorkspaceChange?:(id:string)=>void}){
  const [collapsed,setCollapsed]=useState(false);
  const [mobile,setMobile]=useState(false);
  const [expanded,setExpanded]=useState<string[]>([]);
  const root=useRef<HTMLElement>(null);
  const {favorites}=usePersonalNavigation(section);
  useDialogFocus(open&&mobile,root);
  useEffect(()=>{
    setCollapsed(localStorage.getItem("clientflow-sidebar")==="collapsed");
    try{setExpanded(JSON.parse(localStorage.getItem("clientflow-groups")||"[]"));}catch{}
    const media=window.matchMedia("(max-width: 720px)");
    const sync=()=>setMobile(media.matches);sync();media.addEventListener("change",sync);
    return ()=>media.removeEventListener("change",sync);
  },[]);
  useEffect(()=>{
    const group=menuGroups.find(g=>g.items.includes(section));
    if(group)setExpanded(old=>old.includes(group.label)?old:[...old,group.label]);
  },[section]);
  useEffect(()=>{
    if(!open)return;
    const key=(e:KeyboardEvent)=>{if(e.key==="Escape")close();};window.addEventListener("keydown",key);
    return ()=>window.removeEventListener("keydown",key);
  },[open,close]);
  function toggleSidebar(){const next=!collapsed;setCollapsed(next);localStorage.setItem("clientflow-sidebar",next?"collapsed":"expanded");}
  function toggleGroup(label:string){
    if(collapsed&&!mobile){setCollapsed(false);localStorage.setItem("clientflow-sidebar","expanded");const next=Array.from(new Set([...expanded,label]));setExpanded(next);localStorage.setItem("clientflow-groups",JSON.stringify(next));return;}
    const next=expanded.includes(label)?expanded.filter(x=>x!==label):[...expanded,label];
    setExpanded(next);localStorage.setItem("clientflow-groups",JSON.stringify(next));
  }
  const navLink=(id:string,short=false)=>{const p=pageInfo(id);return <Link key={id} href={p.href} onClick={close} title={p.label} aria-label={p.label} aria-current={section===id?"page":undefined} className={"side-link "+(section===id?"active":"")}><Icon name={p.icon} size={19}/><span className={short?"":"sidebar-copy"}>{p.label}</span></Link>;};
  return <>
    {open&&<button className="sidebar-backdrop" aria-label="Close navigation" onClick={close}/>}
    <aside ref={root} inert={mobile&&!open} role={mobile&&open?"dialog":undefined} aria-modal={mobile&&open?true:undefined} aria-label={mobile&&open?"Navigation":undefined} className={"sidebar live-sidebar new-sidebar nested-sidebar "+(open?"open ":"")+(collapsed?"is-collapsed":"")}>
      <div className="sidebar-brand-row"><Link href="/" aria-label="ClientFlow home" className="sidebar-brand-link"><Brand/></Link>
        <button className="icon-button collapse-button" onClick={toggleSidebar} aria-label={collapsed?"Expand sidebar":"Collapse sidebar"} title={collapsed?"Expand sidebar":"Collapse sidebar"}><Icon name={collapsed?"arrow":"menu"} size={19}/></button>
        <button className="icon-button drawer-close" onClick={close} aria-label="Close navigation"><Icon name="close"/></button></div>
      <div className="workspace-switch">{logo?<img className="workspace-logo" src={logo} alt=""/>:<span className="workspace-avatar">C</span>}<div className="sidebar-copy"><strong>{name}</strong><small>Workspace</small></div></div>
      {!!workspaces&&workspaces.length>1&&<label className="workspace-selector sidebar-copy">Switch workspace<select aria-label="Switch workspace" value={workspaceId||""} onChange={event=>onWorkspaceChange?.(event.target.value)}>{workspaces.map(workspace=><option key={workspace.id} value={workspace.id}>{workspace.name}</option>)}</select></label>}
      <nav className="workspace-nav" aria-label="Main menu">
        <div className="nav-caption">Main menu</div>{navLink("dashboard")}
        {!!favorites.length&&<div className="favorites-nav"><div className="nav-caption">Favourites</div>{favorites.filter(id=>id!=="dashboard"&&allPageIds.includes(id)).map(id=>navLink(id))}</div>}
        {menuGroups.map(g=>{
          const expandedHere=expanded.includes(g.label);
          const active=g.items.includes(section);
          return <div className="nested-group" key={g.label}>
            <button className={"group-toggle "+(active?"group-active":"")} onClick={()=>toggleGroup(g.label)} aria-expanded={expandedHere} title={g.label} aria-label={g.label}>
              <Icon name={g.icon} size={19}/><span className="sidebar-copy">{g.label}</span><Icon name="chevron" size={15} className={"group-chevron sidebar-copy "+(expandedHere?"rotated":"")}/>
            </button>
            <div className={"group-children "+(expandedHere?"expanded":"")} inert={!expandedHere}>
              <div>{g.items.map(id=>navLink(id))}</div>
            </div>
          </div>;
        })}
      </nav>
      <div className="sidebar-end sidebar-copy">ClientFlow · Workspace</div>
    </aside>
  </>;
}
export function WorkspaceTopbar({label,section="dashboard",records,activities,onMenu,onRefresh,refreshing}:{label:string;section?:string;records:SearchRecord[];activities:Activity[];onMenu:()=>void;onRefresh:()=>void;refreshing:boolean}){
  const [panel,setPanel]=useState<"command"|"quick"|"notifications"|"profile"|null>(null);
  const [prefs,setPrefs]=useState(defaultPreferences);
  const [read,setRead]=useState<string[]>([]);
  const ref=useRef<HTMLDivElement>(null);
  const {favorites,recent,toggle}=usePersonalNavigation(section);
  useEffect(()=>{
    const sync=()=>{setPrefs(readPreferences());setRead(readList("clientflow-read"));};
    sync();window.addEventListener("storage",sync);window.addEventListener("clientflow-preferences",sync);
    return ()=>{window.removeEventListener("storage",sync);window.removeEventListener("clientflow-preferences",sync);};
  },[]);
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();setPanel("command");}if(e.key==="Escape")setPanel(null);};
    const click=(e:MouseEvent)=>{if(ref.current&&!ref.current.contains(e.target as Node))setPanel(null);};
    window.addEventListener("keydown",key);window.addEventListener("mousedown",click);
    return ()=>{window.removeEventListener("keydown",key);window.removeEventListener("mousedown",click);};
  },[]);
  const notifications=notificationItems(activities,records);
  const unread=prefs.notifications?notifications.filter(n=>!read.includes(n.id)).length:0;
  function mark(ids:string[]){const next=Array.from(new Set([...read,...ids]));setRead(next);localStorage.setItem("clientflow-read",JSON.stringify(next));}
  const group=menuGroups.find(g=>g.items.includes(section));
  const togglePanel=(p:typeof panel)=>setPanel(panel===p?null:p);
  return <header className="workspace-header app-topbar refined-topbar">
    <div className="header-crumb"><button className="icon-button mobile-menu" aria-label="Open navigation" onClick={onMenu}><Icon name="menu"/></button>
      <Link className="crumb-parent" href="/dashboard">Workspace</Link><span className="crumb-parent">/</span>
      {group&&<><span className="crumb-parent">{group.label}</span><span className="crumb-parent">/</span></>}
      <strong>{label}</strong>
      <button className={"icon-button favorite-button "+(favorites.includes(section)?"selected":"")} onClick={toggle} aria-label={favorites.includes(section)?"Remove from favourites":"Add to favourites"} title={favorites.includes(section)?"Remove from favourites":"Add to favourites"}><Icon name="star" size={17}/></button>
    </div>
    <div className="top-actions" ref={ref}>
      <button className="search-trigger" aria-label="Open command centre" onClick={()=>setPanel("command")}><Icon name="search" size={18}/><span>Search anything</span><kbd>⌘ K</kbd></button>
      <button className="quick-trigger" aria-label="Quick create" aria-expanded={panel==="quick"} onClick={()=>togglePanel("quick")}><Icon name="plus" size={18}/><span>Create</span></button>
      <button className="icon-button top-icon refresh-trigger" aria-label="Refresh workspace" title="Refresh" disabled={refreshing} onClick={onRefresh}><Icon name="refresh" className={refreshing?"spinning":""}/></button>
      <ThemeSelect/>
      <button className="icon-button top-icon notification-trigger" aria-label="Notifications" aria-expanded={panel==="notifications"} onClick={()=>togglePanel("notifications")}><Icon name="bell"/>{unread>0&&<i/>}</button>
      <button className="profile-trigger" aria-label="Open profile menu" aria-expanded={panel==="profile"} onClick={()=>togglePanel("profile")}>
        {prefs.avatar?<img src={prefs.avatar} alt=""/>:<span>{prefs.name.trim().slice(0,1).toUpperCase()||"W"}</span>}<Icon name="chevron" size={15}/>
      </button>
      {panel==="quick"&&<div className="top-popover quick-popover"><div className="popover-heading"><strong>Quick create</strong></div>
        {createTypes.map(t=><Link key={t} href={createHref(t)} onClick={()=>setPanel(null)}><Icon name="plus" size={17}/> New {createLabels[t]}</Link>)}
      </div>}
      {panel==="profile"&&<div className="top-popover profile-popover"><div className="profile-popover-head"><span className="workspace-avatar">{prefs.avatar?<img src={prefs.avatar} alt=""/>:prefs.name.slice(0,1).toUpperCase()}</span><div><strong>{prefs.name}</strong><small>{prefs.email||"Browser-local profile"}</small></div></div>
        <button className="mobile-refresh-action mobile-favourite-action" onClick={()=>{toggle();setPanel(null);}}>{favorites.includes(section)?"Remove from favourites":"Add page to favourites"}</button>
        {accountLinks.slice(0,4).map(([t,h])=><Link key={h} href={h} onClick={()=>setPanel(null)}>{t}</Link>)}
        <Link href="/account/preferences#appearance" onClick={()=>setPanel(null)}>Appearance</Link>
        <button className="mobile-refresh-action" disabled={refreshing} onClick={()=>{setPanel(null);onRefresh();}}>Refresh workspace</button>
        <Link href="/workspace/subscription" onClick={()=>setPanel(null)}>Subscription</Link><Link href="/help" onClick={()=>setPanel(null)}>Help and support</Link>
        <SignOutButton/>
      </div>}
      {panel==="notifications"&&<div className="top-popover notification-popover"><div className="popover-heading"><strong>Notifications</strong><button className="text-action" onClick={()=>mark(notifications.map(n=>n.id))} disabled={!unread}>Mark all read</button></div>
        {!prefs.notifications?<p>Notifications are turned off in preferences.</p>:notifications.length?notifications.slice(0,8).map(n=><div className="notification-item" key={n.id}><Link href={n.href} onClick={()=>{mark([n.id]);setPanel(null);}}><strong>{!read.includes(n.id)&&"● "}{n.title}</strong><small>{n.description} · {formatLocalDate(n.at,prefs)}</small></Link>{!read.includes(n.id)&&<button className="text-action" onClick={()=>mark([n.id])}>Read</button>}</div>):<p>No activity or upcoming deadlines yet.</p>}
        <Link href="/account/notifications" onClick={()=>setPanel(null)}>View notification history</Link>
      </div>}
      {panel==="command"&&<CommandCentre records={records} recent={recent} close={()=>setPanel(null)}/>}
    </div>
  </header>;
}
