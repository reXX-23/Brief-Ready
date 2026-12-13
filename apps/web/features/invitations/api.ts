import { AuthError } from "../auth/api";
import { reportPlanError } from "../plans/store";
import type { Brief } from "../../app/components/dashboard/workspace-types";

export type Invitation = { id: string; brief_id: string | null; scope: "workspace" | "brief"; role: string; email: string | null; method: string; expires_at: string; accepted_at: string | null; revoked_at: string | null };
export type InvitationInput = { workspaceId: string; briefId?: string; scope: "workspace" | "brief"; role: string; method: "link" | "code"; expiresInHours: number };
export type InvitationResult = { invitation: Invitation; link: string | null; code: string | null };
export type BriefPerson = { userId: string; name: string; role: "owner" | "admin" | "editor" | "viewer"; scope: "workspace" | "brief" };
export type BriefRoster = { count: number; members: BriefPerson[]; workspaceId?: string; canInvite?: boolean; invitationBlockedReason?: string | null; isOwner?: boolean; canLeaveBrief?: boolean; canLeaveWorkspace?: boolean };
export function briefInvitationBlockedReason(brief: Brief): string | undefined {
  return brief.planning && !brief.planning.approvedAt ? "Approve this brief before inviting people." : undefined;
}
export type BriefActivity = { id: string; action: "created" | "updated" | "invited" | "joined" | "revoked_invitation" | "left_brief" | "left_workspace"; actor: string | null; createdAt: string };
export type GuestBrief = { id: string; title: string; category: string; role: "editor" | "viewer"; createdAt: string; updatedAt: string; detailCount?: number | null; answeredCount?: number };
export async function sharingRequest<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api/auth/sharing/${path}`, {
    method, credentials: "same-origin", cache: "no-store", headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!response.ok) {
    const value = await response.json().catch(() => null);
    reportPlanError(value);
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
  people: (id: string) => sharingRequest<BriefRoster>(`shared-briefs/${id}/members`),
  activity: (id: string) => sharingRequest<BriefActivity[]>(`shared-briefs/${id}/activity`),
  leave: (id: string, scope: "brief" | "workspace") => sharingRequest<{ scope: "brief" | "workspace"; workspaceId: string }>(`shared-briefs/${id}/leave`, "POST", { scope }),
  brief: (id: string) => sharingRequest<{ document: Brief; canEdit: boolean }>(`shared-briefs/${id}`),
  save: (document: Brief) => sharingRequest<Brief>(`shared-briefs/${document.id}`, "PUT", { document, expectedVersion: document.version }),
};
