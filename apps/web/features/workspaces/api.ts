import { AuthError } from "../auth/api";
import { reportPlanError } from "../plans/store";
import { PlanRequiredError } from "../plans/errors";
import type { Brief, Source, Workspace } from "../../app/components/dashboard/workspace-types";

export type WorkspaceSummary = { id: string; name: string };
export type CloudWorkspace = Workspace & { id: string; accessMembers: { userId: string; role: "owner" | "admin" | "editor" | "viewer" }[] };

async function request<T>(path: string, method = "GET", body?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/auth/workspaces${path}`, {
    method, signal, credentials: "same-origin", cache: "no-store",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const data = await response.json().catch(() => null);
    if (reportPlanError(data)) throw new PlanRequiredError(response.status, data?.message || "Your plan does not include this action.");
    throw new AuthError(response.status, data?.message || "Unable to load or save this workspace.");
  }
  return response.status === 204 ? undefined as T : response.json();
}

async function snapshot(path: string, method = "GET", signal?: AbortSignal): Promise<CloudWorkspace> {
  const value = await request<Omit<CloudWorkspace, "members" | "accessMembers"> & { members: CloudWorkspace["accessMembers"] }>(path, method, undefined, signal);
  return { ...value, members: [], accessMembers: value.members };
}

export const workspaceApi = {
  bootstrap: async (signal?: AbortSignal) => {
    const current = await snapshot("/current", "POST", signal);
    const list = await request<WorkspaceSummary[]>("", "GET", undefined, signal);
    return { current, list };
  },
  get: (id: string, signal?: AbortSignal) => snapshot(`/${id}`, "GET", signal),
  createWorkspace: (name: string) => request<WorkspaceSummary>("", "POST", { name }),
  renameWorkspace: (id: string, name: string) => request<WorkspaceSummary>(`/${id}`, "PATCH", { name }),
  createBrief: (id: string, document: Brief) => request<Brief>(`/${id}/briefs`, "POST", document),
  saveBrief: (id: string, document: Brief) => request<Brief>(`/${id}/briefs/${document.id}`, "PUT", { document, expectedVersion: document.version }),
  deleteBrief: (id: string, document: Brief) => request<void>(`/${id}/briefs/${document.id}?version=${document.version}`, "DELETE"),
  createSource: (id: string, source: Source) => request<Source>(`/${id}/sources`, "POST", source),
};
