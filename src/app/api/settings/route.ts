import repository from "@/lib/business-repository.cjs";
import { NextResponse } from "next/server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export async function GET() { return NextResponse.json(await repository.getSettings()); }
export async function PATCH(request:Request) {
  try { return NextResponse.json(await repository.saveSettings(await request.json())); }
  catch(error) { return NextResponse.json({error:error instanceof Error ? error.message : "Unable to save settings."},{status:400}); }
}
