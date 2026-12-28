const test=require("node:test");
const assert=require("node:assert/strict");
const {matchesCommand}=require("../src/lib/command-matching.cjs");
test("matches natural quick-create phrases",()=>{
  const text="New Expense Create Expense";
  assert.equal(matchesCommand(text,"New expense"),true);
  assert.equal(matchesCommand(text,"create expense"),true);
  assert.equal(matchesCommand(text,"new invoice"),false);
});
test("matching is case insensitive and tolerates extra whitespace",()=>{
  assert.equal(matchesCommand("Business settings","  SETTINGS  business "),true);
  assert.equal(matchesCommand("Business settings","payments"),false);
});

