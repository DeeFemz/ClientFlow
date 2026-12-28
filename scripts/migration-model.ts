import {createHash} from "node:crypto";

type Obj=Record<string,unknown>;
type Row=Record<string,unknown>;
export const tableNames=["workspaces","business_settings","clients","projects","tasks","invoices","invoice_items","quotations","quotation_items","payments","expenses","activities"] as const;
type Table=typeof tableNames[number];
export type MigrationTables=Record<Table,Row[]>;
const types=["clients","projects","tasks","invoices","quotations","payments","expenses"];
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const object=(v:unknown):v is Obj=>!!v&&typeof v==="object"&&!Array.isArray(v);
export const isUuid=(v:unknown):v is string=>typeof v==="string"&&uuidPattern.test(v);
function itemId(parent:string,index:number) {
  const bytes=createHash("sha256").update("clientflow-item:"+parent+":"+index).digest().subarray(0,16);
  bytes[6]=(bytes[6]&15)|80;bytes[8]=(bytes[8]&63)|128;
  const h=bytes.toString("hex");
  return [h.slice(0,8),h.slice(8,12),h.slice(12,16),h.slice(16,20),h.slice(20)].join("-");
}
export function prepareMigration(input:unknown,workspaceId:string) {
  const errors:string[]=[],warnings:string[]=[];
  const tables=Object.fromEntries(tableNames.map(t=>[t,[]])) as unknown as MigrationTables;
  const error=(where:string,message:string)=>errors.push(where+": "+message);
  if(!isUuid(workspaceId))error("workspace","A UUID workspace ID is required.");
  if(!object(input)||!Array.isArray(input.records)){
    error("source","Expected a JSON object with a records array.");
    return {tables,errors,warnings};
  }
  if(input.version!==1)error("source","Only legacy version 1 is supported.");
  for(const key of Object.keys(input))if(!["version","records","settings","activities","invoiceSequence"].includes(key))
    warnings.push("Unmapped top-level field retained in backup: "+key);
  if(input.settings!==undefined&&!object(input.settings))error("settings","Expected an object.");
  const settings=object(input.settings)?input.settings:{};
  function str(v:unknown,fallback:string,where:string):string {
    if(v===undefined||v===null)return fallback;
    if(typeof v!=="string"){error(where,"Expected text.");return fallback;}
    return v;
  }
  function integer(v:unknown,fallback:number,where:string,max=Number.MAX_SAFE_INTEGER):number {
    if(v===undefined||v===null)return fallback;
    if(typeof v!=="number"||!Number.isSafeInteger(v)||v<0||v>max){error(where,"Expected a nonnegative safe integer within range.");return fallback;}
    return v;
  }
  function date(v:unknown,where:string):string|null {
    if(v===undefined||v===null||v==="")return null;
    if(typeof v!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(v)||Number.isNaN(Date.parse(v+"T00:00:00Z"))||new Date(v+"T00:00:00Z").toISOString().slice(0,10)!==v){
      error(where,"Invalid calendar date.");return null;
    }
    return v;
  }
  function timestamp(v:unknown,where:string):string|null {
    if(v===undefined||v===null||v==="")return null;
    if(typeof v!=="string"||!/^\d{4}-\d\d-\d\dT/.test(v)||Number.isNaN(Date.parse(v))){error(where,"Invalid timestamp.");return null;}
    return v;
  }
  const name=str(settings.name,"My business","settings.name");
  if(!name.trim())error("settings.name","Business name is required.");
  tables.workspaces.push({id:workspaceId,name,invoice_sequence:integer(input.invoiceSequence,0,"invoiceSequence")});
  tables.business_settings.push({workspace_id:workspaceId,business_name:name,
    email:str(settings.email,"","settings.email"),phone:str(settings.phone,"","settings.phone"),
    address:str(settings.address,"","settings.address"),logo_data_url:str(settings.logo,"","settings.logo"),
    currency:str(settings.currency,"NGN","settings.currency"),
    default_tax_rate_bps:integer(settings.defaultTaxRateBps,0,"settings.defaultTaxRateBps",10000),
    preferred_plan:str(settings.preferredPlan,"free","settings.preferredPlan")});
  if(input.settings===undefined)warnings.push("No settings found. Default business settings were prepared.");
  const seen=new Map<string,string>();
  const source:Obj[]=[];
  for(const [i,r] of input.records.entries()){
    const where="records["+i+"]";
    if(!object(r)){error(where,"Expected an object.");continue;}
    if(!isUuid(r.id)){error(where,"Record ID must be a UUID.");continue;}
    if(seen.has(r.id.toLowerCase())){error(where,"Duplicate record ID.");continue;}
    if(typeof r.type!=="string"||!types.includes(r.type)){error(where,"Unknown record type.");continue;}
    seen.set(r.id.toLowerCase(),r.type);source.push(r);
  }
  const projectClients=new Map(source.filter(r=>r.type==="projects"&&isUuid(r.id)).map(r=>[String(r.id).toLowerCase(),String(r.clientId||"").toLowerCase()]));
  const names=new Set<string>();
  for(const r of source){
    const key=String(r.type)+":"+String(r.name||"").trim().toLowerCase();
    if(names.has(key)&&r.type!=="payments")warnings.push("Repeated name in "+String(r.type)+": review for possible duplicates.");
    names.add(key);
  }
  const ref=(v:unknown,kind:string,where:string,required=false):string|null=>{
    if(v===undefined||v===null||v===""){if(required)error(where,"Required "+kind+" reference is missing.");return null;}
    if(!isUuid(v)||seen.get(v.toLowerCase())!==kind){error(where,"Reference does not identify an existing "+kind+" record.");return null;}
    return v.toLowerCase();
  };
  const invoiceRefs=new Set<string>(),paymentRefs=new Set<string>();
  const totals=new Map<string,number>(),paid=new Map<string,bigint>();
  for(const r of source){
    const id=String(r.id).toLowerCase(),type=String(r.type) as Table,where=type+"/"+id;
    const title=str(r.name,"",where+".name");
    if(!title.trim())error(where,"Name or reference is required.");
    const detail=str(r.detail,"",where+".detail"),status=str(r.status,"Active",where+".status");
    const amount=integer(r.amount,0,where+".amount");
    const recordDate=date(r.date,where+".date"),created=timestamp(r.createdAt,where+".createdAt");
    const base={id,workspace_id:workspaceId,detail,status,created_at:created,legacy_data:r};
    const client=ref(r.clientId,"clients",where+".clientId",type==="projects"||type==="invoices"||type==="quotations");
    const project=ref(r.projectId,"projects",where+".projectId");
    const invoice=ref(r.invoiceId,"invoices",where+".invoiceId",type==="payments");
    if(client&&project&&projectClients.get(project)!==client)
      error(where,"The linked project belongs to a different client.");
    if(type==="clients")tables.clients.push({...base,name:title,email:str(r.email,"",where+".email"),phone:str(r.phone,"",where+".phone"),notes:str(r.notes,"",where+".notes")});
    if(type==="projects")tables.projects.push({...base,name:title,client_id:client,amount_minor:amount,progress:integer(r.progress,0,where+".progress",100),record_date:recordDate});
    if(type==="tasks")tables.tasks.push({...base,name:title,project_id:project,priority:str(r.priority,"Medium",where+".priority"),assignee:str(r.assignee,"",where+".assignee"),due_date:recordDate});
    if(type==="expenses")tables.expenses.push({...base,name:title,amount_minor:amount,record_date:recordDate});
    if(type==="invoices"||type==="quotations"){
      if(type==="invoices"&&amount<=0)error(where,"Invoice total must be positive.");
      if(type==="invoices"){
        if(invoiceRefs.has(title))error(where,"Duplicate invoice reference.");
        invoiceRefs.add(title);totals.set(id,amount);
      }
      const tax=integer(r.taxAmount,0,where+".taxAmount");
      const subtotal=integer(r.subtotal,amount-tax,where+".subtotal");
      const rate=integer(r.taxRateBps,0,where+".taxRateBps",10000);
      if(subtotal<0||BigInt(subtotal)+BigInt(tax)!==BigInt(amount))error(where,"Stored subtotal and tax do not match total.");
      const rows=Array.isArray(r.items)?r.items:[];
      if(r.items!==undefined&&!Array.isArray(r.items))error(where,"Line items must be an array.");
      let sum=BigInt(0);
      for(const [index,item] of rows.entries()){
        if(!object(item)){error(where,"Invalid line item.");continue;}
        const description=str(item.description,"",where+".items.description");
        const value=integer(item.amount,0,where+".items.amount");
        if(!description.trim()||value<=0)error(where,"Line items require a description and positive amount.");
        sum+=BigInt(value);
        const itemTable=type==="invoices"?"invoice_items":"quotation_items";
        tables[itemTable].push({id:itemId(id,index),workspace_id:workspaceId,[type==="invoices"?"invoice_id":"quotation_id"]:id,position:index,description,amount_minor:value});
      }
      if(rows.length&&sum!==BigInt(subtotal))error(where,"Line items do not match stored subtotal.");
      tables[type].push({...base,client_id:client,project_id:project,reference:title,
        [type==="invoices"?"due_date":"record_date"]:recordDate,subtotal_minor:subtotal,tax_rate_bps:rate,tax_minor:tax,total_minor:amount});
    }
    if(type==="payments"){
      if(amount<=0)error(where,"Payment must be positive.");
      const reference=str(r.paymentReference,"",where+".paymentReference");
      if(reference&&invoice){
        const key=invoice+":"+reference.toLowerCase();
        if(paymentRefs.has(key))error(where,"Duplicate payment reference for invoice.");
        paymentRefs.add(key);
      }
      if(invoice)paid.set(invoice,(paid.get(invoice)||BigInt(0))+BigInt(amount));
      tables.payments.push({...base,name:title,invoice_id:invoice,payment_reference:reference,amount_minor:amount,paid_date:recordDate});
    }
  }
  for(const [id,amount] of paid)if(totals.has(id)&&amount>BigInt(totals.get(id)!))error("invoice/"+id,"Recorded payments exceed the invoice total.");
  if(input.activities!==undefined&&!Array.isArray(input.activities))error("activities","Expected an array.");
  const activities=Array.isArray(input.activities)?input.activities:[];
  const activityIds=new Set<string>();
  for(const [i,a] of activities.entries()){
    const where="activities["+i+"]";
    if(!object(a)||!isUuid(a.id)){error(where,"Activity ID must be a UUID.");continue;}
    const id=a.id.toLowerCase();
    if(activityIds.has(id))error(where,"Duplicate activity ID.");
    activityIds.add(id);
    const at=timestamp(a.at,where+".at");
    if(!at)error(where,"Activity timestamp is required.");
    const recordId=a.recordId===undefined||a.recordId===""||a.recordId===null?null:a.recordId;
    if(recordId!==null&&!isUuid(recordId))error(where,"Activity record ID must be a UUID.");
    tables.activities.push({id,workspace_id:workspaceId,action:str(a.action,"",where+".action"),
      record_type:str(a.type,"",where+".type"),record_id:recordId,name:str(a.name,"",where+".name"),occurred_at:at,legacy_data:a});
  }
  return {tables,errors,warnings};
}

