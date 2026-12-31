import repository from "@/lib/business-repository.cjs";
import { NextResponse } from "next/server";
import { requireBusinessApiAccess } from "@/lib/supabase/business-api-access";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const taskStatusRepository = repository as unknown as {getTaskStatuses():Promise<string[]>;saveTaskStatuses(statuses:unknown):Promise<string[]>};

export async function GET(request: Request) {
  const denied = await requireBusinessApiAccess(request);
  if (denied) return denied;
  return NextResponse.json({statuses: await taskStatusRepository.getTaskStatuses()});
}

export async function PATCH(request: Request) {
  const denied = await requireBusinessApiAccess(request, ["owner", "admin"]);
  if (denied) return denied;
  try {
    const body = await request.json();
    return NextResponse.json({statuses: await taskStatusRepository.saveTaskStatuses(body.statuses)});
  } catch (error) {
    const e = error as Error & {status?: number};
    return NextResponse.json({error:e.message || "Unable to save task statuses."}, {status:e.status || 400});
  }
}
