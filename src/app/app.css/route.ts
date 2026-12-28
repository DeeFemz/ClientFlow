import { readFile } from "node:fs/promises";
import path from "node:path";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET() {
  const css = await readFile(path.join(process.cwd(),"src/app/globals.css"),"utf8");
  return new Response(css.replace('@import "tailwindcss";',""),{headers:{"Content-Type":"text/css"}});
}
