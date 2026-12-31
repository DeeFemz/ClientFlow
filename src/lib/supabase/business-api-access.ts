import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "./config";
import { createSupabaseServerClient } from "./server";
import {
  authorizeWorkspaceMembership,
  WorkspaceAuthorizationError,
  type WorkspaceRole
} from "./workspace-authorization";

const migrationRequired = () => NextResponse.json(
  { error: "Business records remain unavailable until the database-backed repository is implemented." },
  { status: 503 }
);

function workspaceIdFromRequest(request: Request) {
  return request.headers.get("x-workspace-id") ?? new URL(request.url).searchParams.get("workspaceId");
}

export async function requireBusinessApiAccess(
  request: Request,
  allowedRoles: readonly WorkspaceRole[] = ["owner", "admin", "manager", "member"]
) {
  if (!isSupabaseConfigured()) {
    return process.env.NODE_ENV === "development"
      ? null
      : NextResponse.json({ error: "Supabase authentication is not configured." }, { status: 503 });
  }

  const client = await createSupabaseServerClient();
  if (!client) {
    return NextResponse.json({ error: "Supabase authentication is not configured." }, { status: 503 });
  }

  let user;
  try {
    const { data, error } = await client.auth.getUser();
    if (error && (error.status ?? 0) >= 500) {
      return NextResponse.json({ error: "Unable to verify the Supabase session. Please try again." }, { status: 503 });
    }
    user = data.user;
  } catch {
    return NextResponse.json({ error: "Unable to verify the Supabase session. Please try again." }, { status: 503 });
  }

  if (!user) {
    return NextResponse.json({ error: "Authentication is required." }, { status: 401 });
  }

  const workspaceId = workspaceIdFromRequest(request);
  if (!workspaceId) {
    return migrationRequired();
  }

  try {
    await authorizeWorkspaceMembership(
      async (userId, requestedWorkspaceId) => {
        const { data, error } = await client
          .from("workspace_memberships")
          .select("role,status")
          .eq("user_id", userId)
          .eq("workspace_id", requestedWorkspaceId)
          .maybeSingle();
        return { data, error };
      },
      user.id,
      workspaceId,
      allowedRoles
    );
  } catch (error) {
    if (error instanceof WorkspaceAuthorizationError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    return NextResponse.json({ error: "Unable to verify workspace membership. Please try again." }, { status: 503 });
  }

  return migrationRequired();
}
