// Temporary dependency-free preview while the Next.js install completes.
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const css = fs.readFileSync(path.join(__dirname,"src/app/globals.css"),"utf8").replace('@import "tailwindcss";',"");
const html = String.raw`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ClientFlow preview</title><style>${css}</style></head><body><div id="app"></div><script>
const sections = ["Dashboard","Clients","Projects","Tasks","Invoices","Quotations","Payments","Expenses","Calendar","Reports","Team","Settings","Subscription"];
const icons = ["▦","♙","▱","☑","▤","▧","◈","▣","▦","▥","♙","⚙","▤"];
const seed = [
 {type:"clients",name:"Victoria Anderson",detail:"victoria@example.com",status:"Active"},
 {type:"clients",name:"Amara Studio",detail:"hello@example.com",status:"Active"},
 {type:"clients",name:"David Okeke",detail:"david@example.com",status:"Active"},
 {type:"projects",name:"Victoria’s wedding",detail:"Victoria Anderson",status:"In progress",amount:350000},
 {type:"projects",name:"Brand campaign shoot",detail:"Amara Studio",status:"In review",amount:275000},
 {type:"projects",name:"Portrait session",detail:"David Okeke",status:"Pending",amount:225000},
 {type:"invoices",name:"CF-1042",detail:"Victoria Anderson",status:"Partially paid",amount:350000},
 {type:"invoices",name:"CF-1043",detail:"Amara Studio",status:"Paid",amount:275000},
 {type:"invoices",name:"CF-1044",detail:"David Okeke",status:"Paid",amount:225000},
 {type:"payments",name:"Wedding deposit",detail:"CF-1042",amount:150000,status:"Received"},
 {type:"payments",name:"Campaign payment",detail:"CF-1043",amount:275000,status:"Received"},
 {type:"payments",name:"Portrait payment",detail:"CF-1044",amount:225000,status:"Received"},
 {type:"tasks",name:"Confirm wedding shoot schedule",detail:"Victoria’s wedding",status:"To do"},
 {type:"tasks",name:"Review campaign edits",detail:"Brand campaign shoot",status:"To do"}
];
let rows; try { rows=JSON.parse(localStorage.getItem("clientflow-preview")) || seed; } catch {rows=seed}
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money = n => "₦"+Number(n||0).toLocaleString("en-NG");
const slug = s => s.toLowerCase();
const brand = '<span class="brand"><span class="brand-mark"><svg viewBox="0 0 32 32" fill="none"><path d="M8 20V12a4 4 0 0 1 4-4h8M12 24h8a4 4 0 0 0 4-4v-8" stroke="white" stroke-width="3.5" stroke-linecap="round"/><path d="m12 17 5-5m-2 8 5-5" stroke="#a9f1d8" stroke-width="3.5" stroke-linecap="round"/></svg></span>ClientFlow<span class="brand-dot">.</span></span>';
function save(){localStorage.setItem("clientflow-preview",JSON.stringify(rows))}
function chart(){return '<div class="chart-visual"><div class="chart-labels"><span>₦1m</span><span>₦750k</span><span>₦500k</span><span>₦250k</span><span>₦0</span></div><div class="chart-plot"><svg viewBox="0 0 600 180" preserveAspectRatio="none"><defs><linearGradient id="fill" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#7060ea" stop-opacity=".26"/><stop offset="1" stop-color="#7060ea" stop-opacity=".02"/></linearGradient></defs><path d="M0 147 C35 145 42 123 75 127 S115 142 150 109 S200 111 225 98 S255 108 285 90 S325 78 350 86 S390 93 420 58 S465 71 490 49 S530 58 555 31 S583 24 600 15 L600 180 L0 180Z" fill="url(#fill)"/><path d="M0 147 C35 145 42 123 75 127 S115 142 150 109 S200 111 225 98 S255 108 285 90 S325 78 350 86 S390 93 420 58 S465 71 490 49 S530 58 555 31 S583 24 600 15" fill="none" stroke="#6351df" stroke-width="3"/></svg><div class="chart-months">Jan　　　 Feb　　　 Mar　　　 Apr　　　 May　　　 Jun</div></div></div>'}
function render(){
 const section=location.pathname==="/" ? "home" : location.pathname==="/dashboard" ? "dashboard" : location.pathname.split("/").pop();
 const root=document.getElementById("app");
 if(section==="home"){root.innerHTML='<header class="site-header"><div class="site-nav">'+brand+'<a class="button primary" href="/dashboard">Explore dashboard →</a></div></header><section class="hero"><div class="hero-inner"><div class="hero-copy"><div class="eyebrow">✦ YOUR BUSINESS WORKSPACE</div><h1>Every client. Every project. <span>One flow.</span></h1><p>Bring your clients, projects and payments together in one workspace.</p><div class="hero-actions"><a class="button primary large" href="/dashboard">Explore dashboard →</a></div></div><div class="panel">'+chart()+'</div></div></section><p class="demo-footnote" style="padding:20px">Temporary local preview</p>';return}
 const payments=rows.filter(r=>r.type==="payments"), invoices=rows.filter(r=>r.type==="invoices");
 const revenue=payments.reduce((a,r)=>a+Number(r.amount||0),0);
 const outstanding=invoices.reduce((a,r)=>a+Math.max(0,Number(r.amount||0)-payments.filter(p=>p.detail===r.name).reduce((b,p)=>b+Number(p.amount||0),0)),0);
 const name=sections.find(s=>slug(s)===section)||"Dashboard";
 const list=(type)=>'<div class="table-wrap"><table><thead><tr><th>Name</th><th>Details</th><th>Status</th><th>Amount</th></tr></thead><tbody>'+rows.filter(r=>r.type===type).map(r=>'<tr><td><strong>'+esc(r.name)+'</strong></td><td>'+esc(r.detail||"—")+'</td><td><span class="status-badge">'+esc(r.status)+'</span></td><td>'+(r.amount?money(r.amount):"—")+'</td></tr>').join("")+'</tbody></table></div>';
 const cards=[["Payments received",money(revenue),"◈","purple"],["Total clients",rows.filter(r=>r.type==="clients").length,"♙","mint"],["Active projects",rows.filter(r=>r.type==="projects").length,"▱","peach"],["Outstanding",money(outstanding),"▤","blue"]];
 root.innerHTML='<div class="workspace"><aside class="sidebar" id="side"><a class="sidebar-brand" href="/">'+brand+'</a><div class="workspace-switch"><span class="workspace-avatar">A</span><div><strong>Atlas Creative</strong><small>Demo workspace</small></div></div><div class="nav-caption">WORKSPACE</div><nav class="workspace-nav">'+sections.map((s,i)=>'<a class="side-link '+(s===name?"active":"")+'" href="'+(i===0?"/dashboard":"/workspace/"+slug(s))+'"><span style="width:20px;text-align:center">'+icons[i]+'</span>'+s+'</a>').join("")+'</nav><a class="sidebar-home" href="/">← Back to homepage</a></aside><main class="workspace-main"><header class="workspace-header"><div class="header-crumb"><button class="icon-button mobile-menu" onclick="document.getElementById(\'side\').classList.toggle(\'open\')">☰</button>Workspace / <strong>'+name+'</strong></div><span class="demo-pill">Demo mode</span></header><div class="workspace-content">'+
 (section==="dashboard" ? '<div class="page-heading"><div><div class="eyebrow plain">WORKSPACE OVERVIEW</div><h1>Business overview</h1><p>Here’s what’s happening across your workspace.</p></div><button class="button primary" onclick="add(\'clients\')">＋ Add client</button></div><div class="metric-grid">'+cards.map(c=>'<div class="metric-card"><span class="metric-icon '+c[3]+'">'+c[2]+'</span><span class="metric-label">'+c[0]+'</span><strong>'+c[1]+'</strong></div>').join("")+'</div><div class="dashboard-grid"><section class="panel chart-panel"><div class="panel-heading"><div><h2>Revenue overview</h2><p>Illustrative six-month trend</p></div><span class="tiny-pill">Demo chart</span></div>'+chart()+'</section><section class="panel"><div class="panel-heading"><h2>Upcoming tasks</h2></div>'+rows.filter(r=>r.type==="tasks"&&r.status!=="Completed").map(r=>'<div class="task-row"><span><strong>'+esc(r.name)+'</strong><small>'+esc(r.detail)+'</small></span></div>').join("")+'</section></div><section class="panel"><div class="panel-heading"><h2>Recent projects</h2><a class="small-link" href="/workspace/projects">View projects →</a></div>'+list("projects")+'</section>' :
 '<div class="page-heading"><div><div class="eyebrow plain">WORKSPACE</div><h1>'+name+'</h1><p>Local preview records</p></div>'+(["clients","projects","tasks","invoices","quotations","payments","expenses"].includes(section)?'<button class="button primary" onclick="add(\''+section+'\')">＋ Add record</button>':"")+'</div><section class="panel"><div class="panel-heading"><h2>'+name+'</h2></div>'+list(section)+'</section>')+
 '<p class="demo-footnote">Temporary local preview · Changes are stored in this browser.</p></div></main></div>';
}
function add(type){
 const overlay=document.createElement("div");overlay.className="modal-overlay";
 overlay.innerHTML='<div class="modal"><div class="panel-heading"><h2>Add '+esc(type)+'</h2><button class="icon-button" id="close">×</button></div><form><label>Name<input name="name" required></label><label>Details or invoice reference<input name="detail"></label>'+(!["clients","tasks"].includes(type)?'<label>Amount (₦)<input type="number" name="amount" min="1" required></label>':"")+'<button class="button primary">Save record</button></form></div>';
 document.body.appendChild(overlay);overlay.querySelector("#close").onclick=()=>overlay.remove();
 overlay.querySelector("form").onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);rows.push({type,name:f.get("name"),detail:f.get("detail"),amount:Number(f.get("amount")||0),status:type==="tasks"?"To do":"Active"});save();overlay.remove();render()};
}
render();
</script></body></html>`;
http.createServer((req,res)=>{res.writeHead(200,{"Content-Type":"text/html; charset=utf-8"});res.end(html)}).listen(3000,"127.0.0.1",()=>console.log("ClientFlow temporary preview: http://localhost:3000/dashboard"));
