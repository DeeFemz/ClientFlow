import {isDeepStrictEqual} from "node:util";
import {prepareMigration,tableNames,isUuid,type MigrationTables} from "./migration-model.ts";

type Row=Record<string,unknown>;
type Bundle={version:1;workspaceId:string;tables:MigrationTables};
const object=(v:unknown):v is Row=>!!v&&typeof v==="object"&&!Array.isArray(v);
const recordTables=["clients","projects","tasks","invoices","quotations","payments","expenses"] as const;
function sorted(rows:Row[]) {
  return rows.slice().sort((a,b)=>String(a.id??a.workspace_id).localeCompare(String(b.id??b.workspace_id)));
}
function containsNull(v:unknown):boolean {
  if(typeof v==="string")return v.includes("\0");
  if(Array.isArray(v))return v.some(containsNull);
  if(object(v))return Object.entries(v).some(([k,value])=>k.includes("\0")||containsNull(value));
  return false;
}
export function validateBundle(value:unknown):{bundle?:Bundle;errors:string[];warnings:string[]} {
  const errors:string[]=[],warnings:string[]=[];
  if(!object(value)||value.version!==1||!isUuid(value.workspaceId)||!object(value.tables))
    return {errors:["Expected a version 1 business bundle with a workspace UUID and tables."],warnings};
  if(containsNull(value))return {errors:["The bundle contains a null character, which cannot be represented in PostgreSQL text or jsonb."],warnings};
  const raw=value.tables;
  if(Object.keys(raw).some(k=>!tableNames.includes(k as typeof tableNames[number])))
    errors.push("The bundle contains an unknown table.");
  for(const name of tableNames)if(!Array.isArray(raw[name])||!(raw[name] as unknown[]).every(object))
    errors.push("Invalid table: "+name);
  if(errors.length)return {errors,warnings};
  const tables=raw as MigrationTables;
  if(tables.workspaces.length!==1||tables.business_settings.length!==1)
    return {errors:["Expected one workspace and one business settings row."],warnings};
  const workspace=tables.workspaces[0],settings=tables.business_settings[0];
  const records=recordTables.flatMap(t=>tables[t].map(r=>r.legacy_data));
  const activities=tables.activities.map(r=>r.legacy_data);
  const reconstructed=prepareMigration({version:1,records,activities,invoiceSequence:workspace.invoice_sequence,
    settings:{name:settings.business_name,email:settings.email,phone:settings.phone,address:settings.address,
      logo:settings.logo_data_url,currency:settings.currency,defaultTaxRateBps:settings.default_tax_rate_bps,preferredPlan:settings.preferred_plan}
  },value.workspaceId);
  errors.push(...reconstructed.errors);warnings.push(...reconstructed.warnings);
  for(const name of tableNames)if(!isDeepStrictEqual(sorted(tables[name]),sorted(reconstructed.tables[name])))
    errors.push("Prepared rows differ from the validated source representation: "+name);
  if(errors.length)return {errors,warnings};
  return {bundle:value as unknown as Bundle,errors,warnings};
}
function dollarQuote(value:string,prefix:string) {
  let i=0,tag="$"+prefix+"$";
  while(value.includes(tag)){i++;tag="$"+prefix+i+"$";}
  return tag+value+tag;
}
export function makeImportPlan(bundle:Bundle) {
  const counts=Object.fromEntries(tableNames.map(t=>[t,bundle.tables[t].length]));
  const sum=(table:"invoices"|"quotations"|"payments"|"expenses",field:string)=>
    bundle.tables[table].reduce((n,r)=>n+BigInt(Number(r[field]||0)),BigInt(0)).toString();
  const totals={invoiceTotalMinor:sum("invoices","total_minor"),invoiceTaxMinor:sum("invoices","tax_minor"),
    quotationTotalMinor:sum("quotations","total_minor"),paymentMinor:sum("payments","amount_minor"),expenseMinor:sum("expenses","amount_minor")};
  const parts=["-- Offline data-import proposal for review. No database connection was made.\n-- Requires a separately approved matching schema. Do not run against a live workspace.\nBEGIN;"];
  for(const table of tableNames){
    if(!bundle.tables[table].length)continue;
    const data=dollarQuote(JSON.stringify(bundle.tables[table]),"cf_json");
    const key=table==="business_settings"?"workspace_id":"id";
    const body=`DECLARE
  source_row jsonb;
  candidate ${table}%ROWTYPE;
  affected integer;
  inserted_count integer := 0;
  matched_count integer := 0;
BEGIN
  FOR source_row IN SELECT value FROM jsonb_array_elements(${data}::jsonb) LOOP
    candidate := jsonb_populate_record(NULL::${table}, source_row);
    INSERT INTO ${table} SELECT (candidate).* ON CONFLICT DO NOTHING;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF NOT EXISTS (SELECT 1 FROM ${table} AS existing
      WHERE existing.${key} = candidate.${key} AND to_jsonb(existing) = to_jsonb(candidate)) THEN
      RAISE EXCEPTION 'ClientFlow import mismatch in ${table}; transaction cancelled';
    END IF;
    inserted_count := inserted_count + affected;
    matched_count := matched_count + (1 - affected);
  END LOOP;
  RAISE NOTICE '${table}: inserted %, already matching %', inserted_count, matched_count;
END;`;
    parts.push("DO "+dollarQuote(body,"cf_block")+";");
  }
  parts.push("COMMIT;");
  return {sql:parts.join("\n\n")+"\n",report:{status:"prepared",workspaceId:bundle.workspaceId,counts,totals,databaseWrites:0}};
}

