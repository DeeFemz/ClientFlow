import repository from "@/lib/business-repository.cjs";
import { NextResponse } from "next/server";
import { requireBusinessApiAccess } from "@/lib/supabase/business-api-access";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function GET(request: Request) {
  const denied = await requireBusinessApiAccess(request);
  if (denied) return denied;
  return NextResponse.json(await repository.read());
}
async function mutate(request: Request) {
  const denied = await requireBusinessApiAccess(request, ["owner", "admin", "manager"]);
  if (denied) return denied;
  try {
    const body = await request.json();
    return NextResponse.json(await repository.change(request.method,String(body.type || ""),String(body.id || ""),body.record || {}));
  } catch (error) {
    const e = error as Error & {status?:number};
    return NextResponse.json({error:e.message || "Unable to save record."},{status:e.status || 400});
  }
}
export const POST = mutate;
export const PATCH = mutate;
export const DELETE = mutate;
