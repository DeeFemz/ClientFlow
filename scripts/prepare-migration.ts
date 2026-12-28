import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {parseArgs} from "node:util";
import {prepareMigration,tableNames,isUuid} from "./migration-model.ts";

const checksum=(bytes:Buffer)=>createHash("sha256").update(bytes).digest("hex");
export function runPreparation(source:string,output:string,workspaceId:string) {
  if(!isUuid(workspaceId))throw new Error("Provide a valid workspace UUID.");
  const bytes=readFileSync(resolve(source));
  const folder=resolve(output);
  // An existing destination is never reused or overwritten.
  mkdirSync(folder);
  const backup=join(folder,"source.backup.json");
  writeFileSync(backup,bytes,{flag:"wx"});
  const hash=checksum(bytes);
  const backupVerified=checksum(readFileSync(backup))===hash;
  if(!backupVerified)throw new Error("Backup verification failed. No bundle was written.");
  let input:unknown;
  let parseError="";
  try{input=JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/,""));}catch{parseError="Source is not valid JSON.";}
  const result=prepareMigration(input,workspaceId.toLowerCase());
  if(parseError)result.errors.unshift(parseError);
  const counts=Object.fromEntries(tableNames.map(t=>[t,result.tables[t].length]));
  const report={status:result.errors.length?"blocked":"prepared",workspaceId:workspaceId.toLowerCase(),
    sourceSha256:hash,backupVerified,counts,errors:result.errors,warnings:result.warnings,
    databaseWrites:0};
  if(!result.errors.length)writeFileSync(join(folder,"business-bundle.json"),JSON.stringify({version:1,workspaceId:workspaceId.toLowerCase(),tables:result.tables},null,2),{flag:"wx"});
  writeFileSync(join(folder,"report.json"),JSON.stringify(report,null,2),{flag:"wx"});
  return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const {values}=parseArgs({options:{source:{type:"string"},out:{type:"string"},"workspace-id":{type:"string"}}});
    if(!values.source||!values.out||!values["workspace-id"])throw new Error("Usage: --source <file> --out <new-directory> --workspace-id <uuid>");
    const report=runPreparation(values.source,values.out,values["workspace-id"]);
    console.log(JSON.stringify(report,null,2));
    if(report.status==="blocked")process.exitCode=1;
  }catch(error){console.error(error instanceof Error?error.message:"Preparation failed.");process.exitCode=1;}
}

