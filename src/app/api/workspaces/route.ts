import { NextResponse } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function getWorkspaceClient() {
  if (!isSupabaseConfigured()) {
    return {
      error: NextResponse.json({ error: "Supabase workspace storage is not configured." }, { status: 503 })
    };
  }

  const client = await createSupabaseServerClient();
  if (!client) {
    return {
      error: NextResponse.json({ error: "Supabase workspace storage is not configured." }, { status: 503 })
    };
  }

  try {
    const { data, error } = await client.auth.getUser();
    if (error) {
      return {
        error: NextResponse.json({ error: "Unable to verify the Supabase session. Please try again." }, { status: 503 })
      };
    }
    if (!data.user) {
      return { error: NextResponse.json({ error: "Authentication is required." }, { status: 401 }) };
    }
    return { client, user: data.user };
  } catch {
    return {
      error: NextResponse.json({ error: "Unable to verify the Supabase session. Please try again." }, { status: 503 })
    };
  }
}

export async function GET() {
  if (!isSupabaseConfigured() && process.env.NODE_ENV === "development") {
    return NextResponse.json({ workspaces: [], local: true });
  }
  const access = await getWorkspaceClient();
  if ("error" in access) return access.error;

  const { data, error } = await access.client
    .from("workspace_memberships")
    .select("workspace_id,role,workspaces!inner(id,name)")
    .eq("user_id", access.user.id)
    .eq("status", "active")
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ error: "Unable to load your workspaces. Apply the reviewed workspace migration first." }, { status: 503 });
  }
  const workspaces = data.map(membership => {
    const workspace = Array.isArray(membership.workspaces)
      ? membership.workspaces[0]
      : membership.workspaces;
    return workspace
      ? { id: workspace.id, name: workspace.name, role: membership.role }
      : null;
  }).filter(workspace => workspace !== null);
  return NextResponse.json({ workspaces });
}

export async function POST(request: Request) {
  const access = await getWorkspaceClient();
  if ("error" in access) return access.error;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "A valid JSON request body is required." }, { status: 400 });
  }

  const name = typeof body === "object" && body !== null && "name" in body
    ? String(body.name).trim()
    : "";
  if (name.length < 1 || name.length > 120) {
    return NextResponse.json({ error: "Workspace name must be between 1 and 120 characters." }, { status: 400 });
  }

  const { data: workspaceId, error: createError } = await access.client.rpc(
    "create_workspace",
    { workspace_name: name }
  );
  if (createError || typeof workspaceId !== "string") {
    return NextResponse.json({ error: "Unable to create the workspace. Apply the reviewed workspace migration first." }, { status: 503 });
  }

  const { data, error } = await access.client
    .from("workspaces")
    .select("id,name,owner_id")
    .eq("id", workspaceId)
    .single();

  if (error || !data || data.owner_id !== access.user.id) {
    return NextResponse.json({ error: "The workspace was created but could not be verified. Contact support before retrying." }, { status: 503 });
  }
  return NextResponse.json({ workspace: data }, { status: 201 });
}
