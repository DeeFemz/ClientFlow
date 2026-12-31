import repository from "@/lib/business-repository.cjs";
import { NextResponse } from "next/server";
import { requireBusinessApiAccess, type BusinessApiAccess } from "@/lib/supabase/business-api-access";
import { createSupabaseBusinessRepository } from "@/lib/supabase/business-repository";
export const runtime="nodejs";
export const dynamic="force-dynamic";
function getRepository(access: BusinessApiAccess | null) {
  return access
    ? createSupabaseBusinessRepository(access.client, access.workspaceId)
    : repository as unknown as ReturnType<typeof createSupabaseBusinessRepository>;
}
function failure(error: unknown) {
  const value = error as Error & { status?: number };
  const status = value.status && value.status >= 400 && value.status < 600 ? value.status : 500;
  return NextResponse.json({ error: value.message || "Unable to load business settings." }, { status });
}
export async function GET(request: Request) {
  const access = await requireBusinessApiAccess(request);
  if (access instanceof NextResponse) return access;
  try {
    return NextResponse.json(await getRepository(access).getSettings());
  } catch (error) {
    return failure(error);
  }
}
export async function PATCH(request:Request) {
  const access = await requireBusinessApiAccess(request, ["owner", "admin"]);
  if (access instanceof NextResponse) return access;
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
    }
    return NextResponse.json(await getRepository(access).saveSettings(body));
  } catch (error) {
    return failure(error);
  }
}
