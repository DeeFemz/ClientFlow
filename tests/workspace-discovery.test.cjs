const test = require("node:test");
const assert = require("node:assert/strict");
const {notificationItems,sectionHref} = require("../src/lib/workspace-discovery.cjs");
const now = new Date(2026, 0, 10, 12);
const record = (id,type,date,status="Active",amount=0,invoiceId="") => ({id,type,date,status,amount,invoiceId,name:id,detail:""});

test("reminders include overdue and upcoming work and omit completed or distant work",()=>{
  const items=notificationItems([],[
    record("late","tasks","2026-01-09"),record("soon","tasks","2026-01-17"),
    record("done","tasks","2026-01-10","Completed"),record("later","tasks","2026-01-18")
  ],now);
  assert.deepEqual(items.map(x=>x.description),["Overdue task","Due soon task"]);
  assert.equal(items[0].href,"/workspace/tasks?record=late");
});
test("invoice reminders use recorded payments",()=>{
  const items=notificationItems([],[
    record("paid","invoices","2026-01-11","Active",100),
    record("partial","invoices","2026-01-12","Active",100),
    record("p1","payments","2026-01-10","Active",100,"paid"),
    record("p2","payments","2026-01-10","Active",40,"partial")
  ],now);
  assert.deepEqual(items.map(x=>x.title),["partial"]);
});
test("activity for removed records links to its section",()=>{
  const items=notificationItems([{id:"a",action:"Deleted",type:"clients",recordId:"gone",name:"Client",at:"2026-01-10"}],[],now);
  assert.equal(items[0].href,"/workspace/clients");
  assert.equal(sectionHref("dashboard"),"/dashboard");
});

