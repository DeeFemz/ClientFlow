import repository from "@/lib/business-repository.cjs";
import { NextResponse } from "next/server";
import { requireBusinessApiAccess } from "@/lib/supabase/business-api-access";
import { createSupabaseBusinessRepository } from "@/lib/supabase/business-repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function failure(error: unknown) {
  const value = error as Error & { status?: number };
  const status = value.status && value.status >= 400 && value.status < 600 ? value.status : 500;
  return NextResponse.json({ error: value.message || "Unable to update task statuses." }, { status });
}

export async function GET(request: Request) {
  const access = await requireBusinessApiAccess(request);
  if (access instanceof NextResponse) return access;
  try {
    const taskStatusRepository = access
      ? createSupabaseBusinessRepository(access.client, access.workspaceId)
      : repository as unknown as ReturnType<typeof createSupabaseBusinessRepository>;
    return NextResponse.json({ statuses: await taskStatusRepository.getTaskStatuses() });
  } catch (error) {
    return failure(error);
  }
}

export async function PATCH(request: Request) {
  const access = await requireBusinessApiAccess(request, ["owner", "admin"]);
  if (access instanceof NextResponse) return access;
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
    }
    const taskStatusRepository = access
      ? createSupabaseBusinessRepository(access.client, access.workspaceId)
      : repository as unknown as ReturnType<typeof createSupabaseBusinessRepository>;
    return NextResponse.json({statuses: await taskStatusRepository.saveTaskStatuses((body as {statuses?:unknown}).statuses)});
  } catch (error) {
    return failure(error);
  }
}
