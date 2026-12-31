import repository from "@/lib/business-repository.cjs";
import { NextResponse } from "next/server";
import { requireBusinessApiAccess } from "@/lib/supabase/business-api-access";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET(request: Request) {
  const denied = await requireBusinessApiAccess(request);
  if (denied) return denied;
  return NextResponse.json(await repository.getSettings());
}
export async function PATCH(request:Request) {
  const denied = await requireBusinessApiAccess(request, ["owner", "admin"]);
  if (denied) return denied;
  try { return NextResponse.json(await repository.saveSettings(await request.json())); }
  catch(error) { return NextResponse.json({error:error instanceof Error ? error.message : "Unable to save settings."},{status:400}); }
}
