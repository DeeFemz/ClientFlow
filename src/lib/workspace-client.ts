"use client";

export type WorkspaceOption = { id: string; name: string; role: string };
const activeWorkspaceKey = "clientflow-workspace-id";

type WorkspaceContext = {
  configured: boolean;
  workspaces: WorkspaceOption[];
  selectedId: string;
};

async function responseJson(response: Response) {
  try {
    return await response.json() as Record<string, unknown>;
  } catch {
    throw new Error("The workspace service returned an invalid response.");
  }
}

export async function discoverWorkspaces(): Promise<WorkspaceContext> {
  const response = await fetch("/api/workspaces", { cache: "no-store" });
  const data = await responseJson(response);
  if (!response.ok) {
    throw new Error(String(data.error || "Unable to load workspaces."));
  }
  if (data.local === true) return { configured: false, workspaces: [], selectedId: "" };

  const workspaces = Array.isArray(data.workspaces)
    ? data.workspaces.filter((value): value is WorkspaceOption =>
      !!value && typeof value === "object" &&
      typeof (value as WorkspaceOption).id === "string" &&
      typeof (value as WorkspaceOption).name === "string" &&
      typeof (value as WorkspaceOption).role === "string")
    : [];
  const preferred = localStorage.getItem(activeWorkspaceKey);
  const selectedId = workspaces.some(workspace => workspace.id === preferred)
    ? preferred!
    : workspaces[0]?.id ?? "";
  if (selectedId) localStorage.setItem(activeWorkspaceKey, selectedId);
  return { configured: true, workspaces, selectedId };
}

export function selectWorkspace(id: string) {
  if (id) localStorage.setItem(activeWorkspaceKey, id);
  else localStorage.removeItem(activeWorkspaceKey);
  window.dispatchEvent(new Event("clientflow-workspace-change"));
}

export async function workspaceFetch(
  input: string,
  init: RequestInit = {},
  workspaceId?: string
) {
  let selectedId = workspaceId || localStorage.getItem(activeWorkspaceKey) || "";
  if (!selectedId) {
    const context = await discoverWorkspaces();
    selectedId = context.selectedId;
    if (context.configured && !selectedId) {
      throw new Error("Create a workspace before loading business records.");
    }
  }
  const headers = new Headers(init.headers);
  if (selectedId) headers.set("x-workspace-id", selectedId);
  return fetch(input, { ...init, headers });
}

export async function createWorkspace(name: string) {
  const response = await fetch("/api/workspaces", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name })
  });
  const data = await responseJson(response);
  if (!response.ok) throw new Error(String(data.error || "Unable to create a workspace."));
  const workspace = data.workspace as WorkspaceOption | undefined;
  if (!workspace || typeof workspace.id !== "string" || typeof workspace.name !== "string") {
    throw new Error("The workspace was created but the response could not be verified.");
  }
  selectWorkspace(workspace.id);
  return workspace;
}
