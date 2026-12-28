const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const os=require("node:os");
const path=require("node:path");
const {randomUUID}=require("node:crypto");
const workspace="20000000-0000-4000-8000-000000000001";
const client="20000000-0000-4000-8000-000000000002";
const invoice="20000000-0000-4000-8000-000000000003";
async function fixture(){
  const {prepareMigration}=await import("../scripts/migration-model.ts");
  const result=prepareMigration({version:1,settings:{name:"Studio"},records:[
    {id:client,type:"clients",name:"Client $cf_json$ $cf_block$"},
    {id:invoice,type:"invoices",name:"INV-1",clientId:client,amount:10750,subtotal:10000,taxAmount:750,taxRateBps:750,items:[{description:"Work",amount:10000}]},
    {id:randomUUID(),type:"payments",name:"Deposit",invoiceId:invoice,amount:5000,paymentReference:"P-1"}
  ]},workspace);
  assert.deepEqual(result.errors,[]);
  return {version:1,workspaceId:workspace,tables:result.tables};
}
test("validates the bundle and prepares insert-only SQL with reconciliation totals",async()=>{
  const {validateBundle,makeImportPlan}=await import("../scripts/import-plan.ts");
  const checked=validateBundle(await fixture());
  assert.deepEqual(checked.errors,[]);assert.ok(checked.bundle);
  const plan=makeImportPlan(checked.bundle);
  assert.equal(plan.report.totals.invoiceTotalMinor,"10750");
  assert.equal(plan.report.totals.paymentMinor,"5000");
  assert.equal(plan.report.databaseWrites,0);
  assert.match(plan.sql,/ON CONFLICT DO NOTHING/);
  assert.match(plan.sql,/transaction cancelled/);
  assert.match(plan.sql,/DO \$cf_block1\$/);
  assert.match(plan.sql,/\$cf_json1\$/);
  assert.match(plan.sql,/^-- Offline/);
});
test("rejects modified totals, missing rows and unknown tables",async()=>{
  const {validateBundle}=await import("../scripts/import-plan.ts");
  const bundle=await fixture();bundle.tables.invoices[0].total_minor=1;
  assert.ok(validateBundle(bundle).errors.length);
  const missing=await fixture();missing.tables.invoice_items=[];
  assert.ok(validateBundle(missing).errors.length);
  const extra=await fixture();extra.tables.other=[];
  assert.ok(validateBundle(extra).errors.length);
});
test("rejects null characters in values",async()=>{
  const {validateBundle}=await import("../scripts/import-plan.ts");
  const bundle=await fixture();bundle.tables.clients[0].legacy_data.name="bad\0name";
  assert.match(validateBundle(bundle).errors.join("\n"),/null character/);
});
test("writes only a new local plan directory and refuses overwrite",async()=>{
  const {prepareImportFile}=await import("../scripts/prepare-import.ts");
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"clientflow-import-test-"));
  try{
    const input=path.join(dir,"bundle.json"),out=path.join(dir,"plan");
    fs.writeFileSync(input,JSON.stringify(await fixture()));
    const report=prepareImportFile(input,out);
    assert.equal(report.execution,"not performed");
    assert.equal(report.databaseWrites,0);
    assert.equal(fs.existsSync(path.join(out,"import-plan.sql")),true);
    assert.throws(()=>prepareImportFile(input,out));
  }finally{fs.rmSync(dir,{recursive:true,force:true});}
});

