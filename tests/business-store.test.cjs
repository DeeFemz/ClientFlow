const {test,after}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"clientflow-test-"));
process.env.CLIENTFLOW_DATA_FILE=path.join(dir,"workspace.json");
const store=require("../src/lib/business-store.cjs");
after(()=>{
  if(fs.existsSync(process.env.CLIENTFLOW_DATA_FILE)) fs.unlinkSync(process.env.CLIENTFLOW_DATA_FILE);
  fs.rmdirSync(dir);
});
test("client, invoice and partial payment persist together",()=>{
  let db=store.change("POST","clients","",{name:"Test client"});
  const client=db.records[0];
  db=store.change("POST","invoices","",{name:"CF-1001",clientId:client.id,amount:35000000});
  const invoice=db.records.find(r=>r.type==="invoices");
  db=store.change("POST","payments","",{name:"Deposit",invoiceId:invoice.id,amount:15000000,paymentReference:"DEP-001"});
  assert.equal(store.read().records.length,3);
  assert.equal(invoice.amount-db.records.find(r=>r.type==="payments").amount,20000000);
  assert.throws(()=>store.change("POST","payments","",{name:"Too much",invoiceId:invoice.id,amount:20000001,paymentReference:"DEP-002"}),/exceeds/);
  assert.throws(()=>store.change("POST","payments","",{name:"Duplicate",invoiceId:invoice.id,amount:100,paymentReference:"dep-001"}),/already recorded/);
  assert.throws(()=>store.change("DELETE","clients",client.id),/linked/);
});
test("updates and deletes independent tasks",()=>{
  const db=store.change("POST","tasks","",{name:"Prepare shoot",status:"To do"});
  const task=db.records.find(r=>r.type==="tasks");
  store.change("PATCH","tasks",task.id,{status:"Completed"});
  assert.equal(store.read().records.find(r=>r.id===task.id).status,"Completed");
  store.change("DELETE","tasks",task.id);
  assert.equal(store.read().records.some(r=>r.id===task.id),false);
});
test("generates invoice references and calculates tax in kobo",()=>{
  let db=store.change("POST","clients","",{name:"Tax example",email:"client@example.com",notes:"Repeat client"});
  const client=db.records.find(r=>r.name==="Tax example");
  db=store.change("POST","invoices","",{clientId:client.id,items:[
    {description:"Photography",amount:20000000},
    {description:"Editing",amount:5000000}
  ],taxRateBps:750});
  const invoice=db.records.filter(r=>r.type==="invoices").at(-1);
  assert.match(invoice.name,/^CF-\d+$/);
  assert.equal(invoice.subtotal,25000000);
  assert.equal(invoice.taxAmount,1875000);
  assert.equal(invoice.amount,26875000);
  db=store.change("PATCH","invoices",invoice.id,{date:"2027-03-01"});
  assert.equal(db.records.find(r=>r.id===invoice.id).amount,26875000);
  store.change("DELETE","invoices",invoice.id);
  db=store.change("POST","invoices","",{clientId:client.id,items:[{description:"Shoot",amount:10000}]});
  assert.notEqual(db.records.filter(r=>r.type==="invoices").at(-1).name,invoice.name);
});
test("stores task priority and project progress",()=>{
  let db=store.change("POST","clients","",{name:"Progress client"});
  const client=db.records.find(r=>r.name==="Progress client");
  db=store.change("POST","projects","",{name:"Shoot",clientId:client.id,progress:45});
  const project=db.records.find(r=>r.name==="Shoot");
  assert.equal(project.progress,45);
  assert.throws(()=>store.change("PATCH","projects",project.id,{progress:101}),/progress/);
  db=store.change("POST","tasks","",{name:"Edit",projectId:project.id,priority:"High",assignee:"Editor"});
  assert.equal(db.records.find(r=>r.name==="Edit").priority,"High");
  assert.throws(()=>store.change("POST","tasks","",{name:"Invalid",priority:"Unknown"}),/priority/);
});
test("persists task detail, checklist and local discussion fields",()=>{
  const db=store.change("POST","tasks","",{name:"Prepare launch",status:"To do",startDate:"2027-01-05",date:"2027-01-18",estimatedMinutes:90,actualMinutes:25,checklist:[{text:"Draft copy",done:false}],comments:[{text:"Waiting for the first draft",at:"2027-01-05T10:00:00.000Z"}]});
  const task=db.records.find(r=>r.name==="Prepare launch");
  assert.equal(task.startDate,"2027-01-05");
  assert.equal(task.estimatedMinutes,90);
  assert.equal(task.actualMinutes,25);
  assert.deepEqual(task.checklist.map(i=>[i.text,i.done]),[["Draft copy",false]]);
  assert.equal(task.comments[0].text,"Waiting for the first draft");
  const saved=store.change("PATCH","tasks",task.id,{checklist:[{...task.checklist[0],done:true}]});
  assert.equal(saved.records.find(r=>r.id===task.id).comments[0].text,"Waiting for the first draft");
  assert.equal(saved.records.find(r=>r.id===task.id).checklist[0].done,true);
});
test("allows configurable task statuses and retains statuses used by existing tasks",()=>{
  store.change("POST","tasks","",{name:"Review brief",status:"To do"});
  assert.throws(()=>store.saveTaskStatuses(["Ready","Complete"]),/currently used/);
  assert.deepEqual(store.saveTaskStatuses(["To do","Ready","In progress","Blocked","Completed"]),["To do","Ready","In progress","Blocked","Completed"]);
  assert.equal(store.change("POST","tasks","",{name:"Second review",status:"Ready"}).records.at(-1).status,"Ready");
  assert.throws(()=>store.change("POST","tasks","",{name:"Invalid column",status:"Somewhere else"}),/configured task status/);
});
test("saves business settings and plan preferences",()=>{
  const saved=store.saveSettings({name:"Studio",email:"studio@example.com",defaultTaxRateBps:750,preferredPlan:"starter"});
  assert.equal(saved.name,"Studio");
  assert.equal(store.getSettings().defaultTaxRateBps,750);
  assert.equal(store.getSettings().preferredPlan,"starter");
  assert.throws(()=>store.saveSettings({name:"Studio",defaultTaxRateBps:10001}),/tax rate/);
});
test("records business activity with linked project context",()=>{
  let db=store.change("POST","clients","",{name:"History client"});
  const client=db.records.find(r=>r.name==="History client");
  db=store.change("POST","projects","",{name:"History project",clientId:client.id});
  const project=db.records.find(r=>r.name==="History project");
  db=store.change("POST","invoices","",{clientId:client.id,projectId:project.id,amount:50000});
  const invoice=db.records.filter(r=>r.type==="invoices").at(-1);
  db=store.change("POST","payments","",{name:"History deposit",invoiceId:invoice.id,amount:10000,paymentReference:"HISTORY-1"});
  const event=db.activities.at(-1);
  assert.equal(event.action,"Created");
  assert.equal(event.projectId,project.id);
  assert.equal(event.clientId,client.id);
});
