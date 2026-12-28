const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {randomUUID}=require("node:crypto");
const workspace="10000000-0000-4000-8000-000000000001";
const client="10000000-0000-4000-8000-000000000002";
const project="10000000-0000-4000-8000-000000000003";
const invoice="10000000-0000-4000-8000-000000000004";
const payment="10000000-0000-4000-8000-000000000005";
const fixture=()=>({version:1,settings:{name:"Studio",currency:"NGN"},invoiceSequence:4,records:[
  {id:client,type:"clients",name:"Client",status:"Active",amount:0},
  {id:project,type:"projects",name:"Project",clientId:client,amount:0,progress:30},
  {id:invoice,type:"invoices",name:"CF-0004",clientId:client,projectId:project,amount:10750,subtotal:10000,taxAmount:750,taxRateBps:750,items:[{description:"Work",amount:10000}],date:"2026-12-01"},
  {id:payment,type:"payments",name:"Deposit",invoiceId:invoice,amount:5000,paymentReference:"DEP-1"}
],activities:[]});
test("normalises linked records and integer amounts without changing input",async()=>{
  const {prepareMigration}=await import("../scripts/migration-model.ts");
  const input=fixture(),original=JSON.stringify(input);
  const result=prepareMigration(input,workspace);
  assert.deepEqual(result.errors,[]);
  assert.equal(JSON.stringify(input),original);
  assert.equal(result.tables.projects[0].client_id,client);
  assert.equal(result.tables.invoices[0].total_minor,10750);
  assert.equal(result.tables.invoice_items[0].amount_minor,10000);
  assert.equal(result.tables.payments[0].invoice_id,invoice);
  assert.equal(result.tables.workspaces[0].invoice_sequence,4);
  assert.equal(prepareMigration(input,workspace).tables.invoice_items[0].id,result.tables.invoice_items[0].id);
});
test("reports duplicate IDs, missing references and mismatched totals",async()=>{
  const {prepareMigration}=await import("../scripts/migration-model.ts");
  const input=fixture();
  input.records.push({...input.records[0]});
  input.records[1].clientId=randomUUID();
  input.records[2].taxAmount=1;
  const errors=prepareMigration(input,workspace).errors.join("\n");
  assert.match(errors,/Duplicate record ID/);
  assert.match(errors,/Reference does not identify/);
  assert.match(errors,/subtotal and tax/);
});
test("reports duplicate payment references and overpayment",async()=>{
  const {prepareMigration}=await import("../scripts/migration-model.ts");
  const input=fixture();
  input.records.push({...input.records[3],id:randomUUID(),amount:6000,paymentReference:"dep-1"});
  const errors=prepareMigration(input,workspace).errors.join("\n");
  assert.match(errors,/Duplicate payment reference/);
  assert.match(errors,/exceed/);
});
test("rejects invalid calendar dates and unsupported record types",async()=>{
  const {prepareMigration}=await import("../scripts/migration-model.ts");
  const input=fixture();input.records[2].date="2026-02-30";input.records[0].type="unknown";
  const errors=prepareMigration(input,workspace).errors.join("\n");
  assert.match(errors,/Invalid calendar date/);assert.match(errors,/Unknown record type/);
});
test("checks the client and project relationship on documents",async()=>{
  const {prepareMigration}=await import("../scripts/migration-model.ts");
  const input=fixture(),other=randomUUID();
  input.records.push({id:other,type:"clients",name:"Other client"});
  input.records[2].clientId=other;
  assert.match(prepareMigration(input,workspace).errors.join("\n"),/different client/);
});
test("prepared row fields correspond to the draft table columns",async()=>{
  const {prepareMigration,tableNames}=await import("../scripts/migration-model.ts");
  const input=fixture();
  input.records.push(
    {id:randomUUID(),type:"tasks",name:"Task",projectId:project},
    {id:randomUUID(),type:"quotations",name:"Quote",clientId:client,amount:100,items:[{description:"Work",amount:100}]},
    {id:randomUUID(),type:"expenses",name:"Expense",amount:200}
  );
  input.activities.push({id:randomUUID(),action:"Created",type:"clients",recordId:client,name:"Client",at:"2026-12-01T12:00:00.000Z"});
  const result=prepareMigration(input,workspace);
  assert.deepEqual(result.errors,[]);
  const sql=fs.readFileSync(path.join(__dirname,"../database/business-schema.draft.sql"),"utf8");
  for(const table of tableNames){
    const match=sql.match(new RegExp("CREATE TABLE "+table+" \\(([\\s\\S]*?)\\n\\);"));
    assert.ok(match,"Missing table "+table);
    const columns=new Set(Array.from(match[1].matchAll(/^  ([a-z_]+) (?:uuid|text|bigint|integer|date|timestamptz|jsonb)\b/gm),m=>m[1]));
    for(const row of result.tables[table])assert.deepEqual(new Set(Object.keys(row)),columns,table);
  }
});
test("backs up exact source bytes and refuses an existing destination",async()=>{
  const {runPreparation}=await import("../scripts/prepare-migration.ts");
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"clientflow-migration-test-"));
  try{
    const source=path.join(dir,"source.json"),out=path.join(dir,"prepared");
    const bytes=Buffer.from(JSON.stringify(fixture(),null,2));fs.writeFileSync(source,bytes);
    const report=runPreparation(source,out,workspace);
    assert.equal(report.status,"prepared");assert.equal(report.backupVerified,true);assert.equal(report.databaseWrites,0);
    assert.deepEqual(fs.readFileSync(path.join(out,"source.backup.json")),bytes);
    assert.deepEqual(fs.readFileSync(source),bytes);
    assert.throws(()=>runPreparation(source,out,workspace));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test("keeps a backup and report but no bundle for invalid input",async()=>{
  const {runPreparation}=await import("../scripts/prepare-migration.ts");
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"clientflow-migration-test-"));
  try{
    const source=path.join(dir,"source.json"),out=path.join(dir,"prepared");
    fs.writeFileSync(source,"not JSON");
    const report=runPreparation(source,out,workspace);
    assert.equal(report.status,"blocked");assert.equal(report.backupVerified,true);
    assert.equal(fs.existsSync(path.join(out,"business-bundle.json")),false);
    assert.equal(fs.readFileSync(path.join(out,"source.backup.json"),"utf8"),"not JSON");
    assert.equal(fs.existsSync(path.join(out,"report.json")),true);
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

