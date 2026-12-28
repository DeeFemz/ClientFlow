const {test}=require("node:test");
const assert=require("node:assert/strict");
const {summarize}=require("../src/lib/reporting.cjs");

test("reports separate selected-year cash flow from current balances",()=>{
  const records=[
    {id:"c",type:"clients",name:"Client"},
    {id:"p",type:"projects",name:"Shoot",status:"In progress",progress:50},
    {id:"i",type:"invoices",name:"CF-1",clientId:"c",projectId:"p",amount:100000},
    {id:"a",type:"payments",invoiceId:"i",amount:40000,date:"2026-01-05"},
    {id:"b",type:"payments",invoiceId:"i",amount:10000,date:"2025-12-31"},
    {id:"e",type:"expenses",amount:5000,date:"2026-01-10"}
  ];
  const report=summarize(records,2026);
  assert.equal(report.revenue,40000);
  assert.equal(report.expenses,5000);
  assert.equal(report.outstanding,50000);
  assert.equal(report.monthly[0].revenue,40000);
  assert.equal(report.clients[0].outstanding,50000);
  assert.equal(report.projects[0].invoiced,100000);
});
