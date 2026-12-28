import {readFileSync,writeFileSync,mkdirSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {parseArgs} from "node:util";
import {validateBundle,makeImportPlan} from "./import-plan.ts";

export function prepareImportFile(source:string,output:string) {
  const bytes=readFileSync(resolve(source));
  const sourceSha256=createHash("sha256").update(bytes).digest("hex");
  const input:unknown=JSON.parse(bytes.toString("utf8").replace(/^\uFEFF/,""));
  const checked=validateBundle(input);
  if(!checked.bundle)throw new Error(checked.errors.join("\n"));
  const plan=makeImportPlan(checked.bundle);
  const report={...plan.report,sourceSha256,warnings:checked.warnings,execution:"not performed"};
  const folder=resolve(output);
  mkdirSync(folder);
  writeFileSync(join(folder,"import-plan.sql"),plan.sql,{flag:"wx"});
  writeFileSync(join(folder,"report.json"),JSON.stringify(report,null,2),{flag:"wx"});
  return report;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const {values}=parseArgs({options:{bundle:{type:"string"},out:{type:"string"}}});
    if(!values.bundle||!values.out)throw new Error("Usage: --bundle <business-bundle.json> --out <new-directory>");
    console.log(JSON.stringify(prepareImportFile(values.bundle,values.out),null,2));
  }catch(error){console.error(error instanceof Error?error.message:"Import preparation failed.");process.exitCode=1;}
}

