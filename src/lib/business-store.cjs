const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");

const types = ["clients","projects","tasks","invoices","payments","expenses","quotations"];
const file = process.env.CLIENTFLOW_DATA_FILE || path.join(process.cwd(), "data", "workspace.json");
const defaultTaskStatuses = ["To do","In progress","Blocked","Completed"];
const empty = () => ({version:1, records:[], taskStatuses:defaultTaskStatuses});
function addActivity(db,action,record) {
  if (!Array.isArray(db.activities)) db.activities=[];
  const invoice=db.records.find(r=>r.id===record.invoiceId && r.type==="invoices");
  const projectId=record.type==="projects" ? record.id : record.projectId || invoice?.projectId || "";
  const project=db.records.find(r=>r.id===projectId && r.type==="projects");
  db.activities.push({id:randomUUID(),action,type:record.type,recordId:record.id,name:record.name,
    clientId:record.clientId || invoice?.clientId || project?.clientId || "",projectId,
    at:new Date().toISOString()});
}
function read() {
  if (!fs.existsSync(/*turbopackIgnore: true*/ file)) return empty();
  const db=JSON.parse(fs.readFileSync(/*turbopackIgnore: true*/ file,"utf8"));
  if (!Array.isArray(db.taskStatuses) || !db.taskStatuses.length) db.taskStatuses=defaultTaskStatuses;
  for (const task of db.records.filter(r=>r.type==="tasks")) if (task.status && !db.taskStatuses.includes(task.status)) db.taskStatuses.push(task.status);
  return db;
}
function getTaskStatuses() { return read().taskStatuses; }
function saveTaskStatuses(input) {
  if (!Array.isArray(input)) fail("Provide task status names.");
  const statuses=[...new Set(input.map(s=>String(s).trim()).filter(Boolean))];
  if (statuses.length<2 || statuses.length>12 || statuses.some(s=>s.length>40)) fail("Use 2 to 12 task statuses, each up to 40 characters.");
  const db=read();
  const used=new Set(db.records.filter(r=>r.type==="tasks").map(r=>r.status));
  if ([...used].some(s=>!statuses.includes(s))) fail("Keep every status currently used by a task.");
  db.taskStatuses=statuses;write(db);return statuses;
}
function write(db) {
  fs.mkdirSync(path.dirname(file),{recursive:true});
  const temp = file + ".tmp";
  fs.writeFileSync(temp,JSON.stringify(db,null,2));
  fs.renameSync(temp,file);
}
const defaultSettings={name:"My business",email:"",phone:"",address:"",logo:"",currency:"NGN",defaultTaxRateBps:0,preferredPlan:"free"};
function getSettings() { return {...defaultSettings,...read().settings}; }
function saveSettings(input) {
  const name=String(input.name || "").trim().slice(0,160);
  if (!name) fail("Business name is required.");
  const rate=Number(input.defaultTaxRateBps || 0);
  if (!Number.isSafeInteger(rate) || rate<0 || rate>10000) fail("Enter a tax rate between 0 and 100 percent.");
  const logo=String(input.logo || "");
  if (logo.length>750000 || (logo && !/^data:image\/(png|jpeg|webp);base64,/.test(logo))) fail("Choose a PNG, JPEG or WebP logo under 500 KB.");
  const preferredPlan=String(input.preferredPlan || getSettings().preferredPlan);
  if (!["free","starter","professional","business"].includes(preferredPlan)) fail("Choose a valid plan preference.");
  const db=read();
  db.settings={name,email:String(input.email || "").slice(0,254),phone:String(input.phone || "").slice(0,60),
    address:String(input.address || "").slice(0,1000),logo,currency:"NGN",defaultTaxRateBps:rate,preferredPlan};
  write(db);
  return db.settings;
}
function fail(message,status=400) { const e = new Error(message); e.status=status; throw e; }
function change(method,type,id,input={}) {
  if (!types.includes(type)) fail("Unknown record type.",404);
  const db=read();
  const previous=db.records.find(r=>r.id===id && r.type===type);
  if (method!=="POST" && !previous) fail("Record not found.",404);
  if (method==="DELETE") {
    if (db.records.some(r=>r.id!==id && [r.clientId,r.projectId,r.invoiceId].includes(id))) fail("This record is linked to other records. Remove the linked records first.");
    db.records=db.records.filter(r=>r.id!==id);
    addActivity(db,"Deleted",previous);
    write(db); return db;
  }
  if (!["POST","PATCH"].includes(method)) fail("Unsupported action.",405);
  const value={...previous,...input};
  let name=String(value.name || "").trim().slice(0,160);
  if (type==="invoices" && method==="POST" && !name) {
    let sequence=Math.max(Number(db.invoiceSequence || 0),...db.records.filter(r=>r.type==="invoices").map(r=>Number(/^CF-(\d+)$/.exec(r.name)?.[1] || 0)));
    do { sequence++; name="CF-"+String(sequence).padStart(4,"0"); }
    while (db.records.some(r=>r.type==="invoices" && r.name===name));
    db.invoiceSequence=sequence;
  }
  if (!name) fail("A name is required.");
  let amount=Number(value.amount || 0);
  let items=[];
  if (["invoices","quotations"].includes(type) && Array.isArray(value.items) && value.items.length) {
    items=value.items.map(item=>({description:String(item.description || "").trim().slice(0,200),amount:Number(item.amount)}));
    if (!items.length || items.some(item=>!item.description || !Number.isSafeInteger(item.amount) || item.amount<=0)) fail("Enter a description and positive amount for each line.");
    amount=items.reduce((sum,item)=>sum+item.amount,0);
  } else if (["invoices","quotations"].includes(type) && Array.isArray(input.items) && !input.items.length) {
    fail("Add at least one line item.");
  } else if (previous?.items?.length) {
    items=previous.items;
    amount=items.reduce((sum,item)=>sum+item.amount,0);
  }
  if (!Number.isSafeInteger(amount) || amount<0) fail("Enter a valid amount.");
  let subtotal=amount, taxAmount=0, taxRateBps=0;
  if (["invoices","quotations"].includes(type)) {
    taxRateBps=Number(value.taxRateBps || 0);
    if (!Number.isSafeInteger(taxRateBps) || taxRateBps<0 || taxRateBps>10000) fail("Enter a tax rate between 0 and 100 percent.");
    subtotal=previous && !items.length && input.amount===undefined ? (previous.subtotal ?? amount) : amount;
    taxAmount=Math.round(subtotal*taxRateBps/10000);
    amount=subtotal+taxAmount;
    if (!Number.isSafeInteger(amount)) fail("Invoice total is too large.");
  }
  const date=String(value.date || "");
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail("Enter a valid date.");
  const clientId=String(value.clientId || "");
  const projectId=String(value.projectId || "");
  const invoiceId=String(value.invoiceId || "");
  const find=(key,t)=>db.records.find(r=>r.id===key && r.type===t);
  if (clientId && !find(clientId,"clients")) fail("Choose an existing client.");
  if (projectId && !find(projectId,"projects")) fail("Choose an existing project.");
  if (invoiceId && !find(invoiceId,"invoices")) fail("Choose an existing invoice.");
  if (["projects","invoices","quotations"].includes(type) && !clientId) fail("Choose a client.");
  if (type==="payments") {
    const invoice=find(invoiceId,"invoices");
    if (!invoice || amount<=0) fail("Choose an invoice and enter a payment amount.");
    const reference=String(value.paymentReference || "").trim().slice(0,160);
    if (method==="POST" && !reference) fail("Enter a payment reference.");
    if (reference && db.records.some(r=>r.type==="payments" && r.invoiceId===invoiceId && r.id!==id && String(r.paymentReference || "").toLowerCase()===reference.toLowerCase()))
      fail("This payment reference is already recorded for the invoice.");
    const paid=db.records.filter(r=>r.type==="payments" && r.invoiceId===invoiceId && r.id!==id).reduce((a,r)=>a+r.amount,0);
    if (paid+amount>invoice.amount) fail("Payment exceeds the outstanding balance.");
  }
  if (type==="invoices") {
    if (amount<=0) fail("Invoice amount must be greater than zero.");
    const paid=db.records.filter(r=>r.type==="payments" && r.invoiceId===id).reduce((a,r)=>a+r.amount,0);
    if (amount<paid) fail("Invoice amount cannot be below recorded payments.");
    if (db.records.some(r=>r.type==="invoices" && r.name===name && r.id!==id)) fail("Invoice reference already exists.");
  }
  const priority=String(value.priority || "Medium");
  if (type==="tasks" && !["Low","Medium","High","Urgent"].includes(priority)) fail("Choose a valid task priority.");
  if (type==="tasks" && !db.taskStatuses.includes(String(value.status || "To do"))) fail("Choose a configured task status.");
  const minutes=(field,label)=>{const n=Number(value[field]||0);if(!Number.isInteger(n)||n<0||n>1000000)fail(`Enter valid ${label} minutes.`);return n;};
  let checklist=[];
  if (type==="tasks") {
    if (value.checklist!==undefined && !Array.isArray(value.checklist)) fail("Checklist data is invalid.");
    checklist=(value.checklist || previous?.checklist || []).slice(0,40).map((item,i)=>({id:String(item.id||randomUUID()),text:String(item.text||"").trim().slice(0,180),done:Boolean(item.done)})).filter(item=>item.text);
    if (value.comments!==undefined && !Array.isArray(value.comments)) fail("Discussion data is invalid.");
  }
  const progress=Number(value.progress || 0);
  if (type==="projects" && (!Number.isInteger(progress) || progress<0 || progress>100)) fail("Enter project progress from 0 to 100.");
  const record={id:previous?.id || randomUUID(),type,name,detail:String(value.detail || "").slice(0,2000),amount,items,date,clientId,projectId,invoiceId,status:String(value.status || (type==="tasks"?(db.taskStatuses[0]||"To do"):"Active")).slice(0,40),createdAt:previous?.createdAt || new Date().toISOString(),
    ...(["invoices","quotations"].includes(type) ? {subtotal,taxAmount,taxRateBps} : {}),
    ...(type==="tasks" ? {priority,assignee:String(value.assignee || "").slice(0,160),startDate:String(value.startDate||"").slice(0,10),estimatedMinutes:minutes("estimatedMinutes","estimate"),actualMinutes:minutes("actualMinutes","actual time"),archived:Boolean(value.archived),parentTaskId:String(value.parentTaskId||""),checklist,comments:(value.comments||previous?.comments||[]).slice(-200).map(c=>({id:String(c.id||randomUUID()),text:String(c.text||"").trim().slice(0,2000),at:String(c.at||new Date().toISOString())})).filter(c=>c.text)} : {}),
    ...(type==="payments" ? {paymentReference:String(value.paymentReference || "").trim().slice(0,160)} : {}),
    ...(type==="projects" ? {progress:value.status==="Completed" ? 100 : progress} : {}),
    ...(type==="clients" ? {email:String(value.email || "").slice(0,254),phone:String(value.phone || "").slice(0,60),notes:String(value.notes || "").slice(0,2000)} : {})};
  if (previous) db.records=db.records.map(r=>r.id===id?record:r);
  else db.records.push(record);
  addActivity(db,previous ? "Updated" : "Created",record);
  write(db); return db;
}
module.exports={read,change,types,getSettings,saveSettings,getTaskStatuses,saveTaskStatuses};
