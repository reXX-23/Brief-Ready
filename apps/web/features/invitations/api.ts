import { AuthError } from "../auth/api";
import type { Brief } from "../../app/components/dashboard/workspace-types";

export type Invitation = { id: string; brief_id: string | null; scope: "workspace" | "brief"; role: string; email: string | null; method: string; expires_at: string; accepted_at: string | null; revoked_at: string | null };
export type InvitationInput = { workspaceId: string; briefId?: string; scope: "workspace" | "brief"; role: string; method: "link" | "code"; expiresInHours: number };
export type InvitationResult = { invitation: Invitation; link: string | null; code: string | null };
export type BriefPerson = { userId: string; name: string; role: "owner" | "admin" | "editor" | "viewer"; scope: "workspace" | "brief" };
export type GuestBrief = { id: string; title: string; category: string; role: "editor" | "viewer"; createdAt: string; updatedAt: string; detailCount?: number | null; answeredCount?: number };
export async function sharingRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/auth/sharing/${path}`, {
    method, credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const value = await response.json().catch(() => null);
    throw new AuthError(response.status, value?.message || "Sharing request failed.");
  }
  return response.status === 204 ? undefined as T : response.json();
}
export const invitationApi = {
  create: (input: InvitationInput) => sharingRequest<InvitationResult>("invitations", "POST", input),
  list: (workspaceId: string) => sharingRequest<Invitation[]>(`invitations?workspace_id=${workspaceId}`),
  revoke: (id: string) => sharingRequest<void>(`invitations/${id}`, "DELETE"),
  accept: (secret: string, method: "link" | "code") => sharingRequest<{ scope: "workspace" | "brief"; workspaceId: string; briefId: string | null }>("invitations/accept", "POST", { secret, method }),
  briefs: () => sharingRequest<{ id: string; title: string }[]>("shared-briefs"),
  guestBriefs: () => sharingRequest<GuestBrief[]>("shared-briefs?guest_only=true"),
  people: (id: string) => sharingRequest<{ count: number; members: BriefPerson[] }>(`shared-briefs/${id}/members`),
  brief: (id: string) => sharingRequest<{ document: Brief; canEdit: boolean }>(`shared-briefs/${id}`),
  save: (document: Brief) => sharingRequest<Brief>(`shared-briefs/${document.id}`, "PUT", { document, expectedVersion: document.version }),
};
