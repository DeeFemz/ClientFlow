import repository from "@/lib/business-repository.cjs";
import { NextResponse } from "next/server";
import { requireBusinessApiAccess, type BusinessApiAccess } from "@/lib/supabase/business-api-access";
import { createSupabaseBusinessRepository } from "@/lib/supabase/business-repository";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type BusinessRepository = ReturnType<typeof createSupabaseBusinessRepository>;

function getRepository(access: BusinessApiAccess | null): BusinessRepository {
  return access
    ? createSupabaseBusinessRepository(access.client, access.workspaceId)
    : repository as unknown as BusinessRepository;
}

function failure(error: unknown) {
  const value = error as Error & { status?: number };
  const status = value.status && value.status >= 400 && value.status < 600 ? value.status : 500;
  return NextResponse.json({ error: value.message || "Unable to load business records." }, { status });
}

export async function GET(request: Request) {
  const access = await requireBusinessApiAccess(request);
  if (access instanceof NextResponse) return access;
  try {
    return NextResponse.json(await getRepository(access).read());
  } catch (error) {
    return failure(error);
  }
}
async function mutate(request: Request) {
  const access = await requireBusinessApiAccess(request, ["owner", "admin", "manager"]);
  if (access instanceof NextResponse) return access;
  try {
    const body = await request.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
    }
    return NextResponse.json(await getRepository(access).change(
      request.method,
      String(body.type || ""),
      String(body.id || ""),
      body.record || {}
    ));
  } catch (error) {
    return failure(error);
  }
}
export const POST = mutate;
export const PATCH = mutate;
export const DELETE = mutate;
