export const workspaceRoles = ["owner", "admin", "manager", "member"] as const;
export type WorkspaceRole = (typeof workspaceRoles)[number];

export type WorkspaceMembership = {
  role: WorkspaceRole;
  status: "active" | "suspended";
};

export class WorkspaceAuthorizationError extends Error {
  readonly status: 400 | 403 | 503;

  constructor(
    message: string,
    status: 400 | 403 | 503
  ) {
    super(message);
    this.name = "WorkspaceAuthorizationError";
    this.status = status;
  }
}

export function isWorkspaceId(value: string | null | undefined): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

export function roleCanAccess(role: WorkspaceRole, allowedRoles: readonly WorkspaceRole[]) {
  return allowedRoles.includes(role);
}

export async function authorizeWorkspaceMembership(
  lookup: (userId: string, workspaceId: string) => Promise<{
    data: WorkspaceMembership | null;
    error: { message: string } | null;
  }>,
  userId: string,
  workspaceId: string | null | undefined,
  allowedRoles: readonly WorkspaceRole[]
): Promise<WorkspaceRole> {
  if (!isWorkspaceId(workspaceId)) {
    throw new WorkspaceAuthorizationError("A valid workspace ID is required.", 400);
  }

  const { data, error } = await lookup(userId, workspaceId);
  if (error) {
    throw new WorkspaceAuthorizationError("Unable to verify workspace membership.", 503);
  }
  if (!data || data.status !== "active") {
    throw new WorkspaceAuthorizationError("You do not have access to this workspace.", 403);
  }
  if (!workspaceRoles.includes(data.role)) {
    throw new WorkspaceAuthorizationError("Workspace membership has an invalid role.", 403);
  }
  if (!roleCanAccess(data.role, allowedRoles)) {
    throw new WorkspaceAuthorizationError("Your workspace role cannot perform this action.", 403);
  }
  return data.role;
}
