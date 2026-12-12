"use client";

import { AsyncForm } from "../shared/async-form";

import { useState } from "react";
import { ActionDropdown } from "../shared/action-dropdown";
import { Button } from "../shared/button";
import DashboardDialog from "./dashboard-dialog";
import type { Brief } from "./workspace-types";
import styles from "./brief-actions.module.css";
import { useWorkspaceRouter } from "../../../features/workspaces/navigation";
import { useWorkspace } from "./workspace-store";
import { useAuthUser } from "../../../features/auth/hooks";
import LeaveBriefDialog from "../../../features/invitations/leave-brief-dialog";
import BriefPeople from "../../../features/invitations/brief-people";
import { briefHref } from "./brief-fields";

export type BriefActionHandlers = { onRename: (id: string, title: string) => Promise<boolean>; onDelete: (id: string) => Promise<boolean>; onNew: () => void };
export default function BriefActions({ brief, onRename, onDelete, onNew, className }: BriefActionHandlers & { brief: Brief; className?: string }) {
  const [action, setAction] = useState<"rename" | "delete" | "leave" | null>(null);
  const { workspace } = useWorkspace();
  const { data: user } = useAuthUser();
  const role = workspace.accessMembers.find((member) => member.userId === user?.id)?.role;
  if (brief.sharedAccess) return <SharedBriefActions brief={brief} className={className} />;
  if (role === "viewer") return <SharedBriefActions brief={brief} className={className} leaveScope="workspace" />;
  return <><ActionDropdown className={className} menuLabel={`Modify ${brief.title}`} options={[{ label: "Rename", icon: "compose", onSelect: () => setAction("rename") }, { label: "Delete", icon: "trash", onSelect: () => setAction("delete") }, { label: "New brief", icon: "plus", onSelect: onNew }, ...(role && role !== "owner" ? [{ label: "Leave workspace", icon: "logout" as const, onSelect: () => setAction("leave") }] : [])]} />{action === "leave" ? <LeaveBriefDialog brief={brief} scope="workspace" onClose={() => setAction(null)} /> : action && <BriefActionDialog key={action} brief={brief} action={action} onSave={(title) => action === "rename" ? onRename(brief.id, title) : onDelete(brief.id)} onClose={() => setAction(null)} />}</>;
}

function SharedBriefActions({ brief, className, leaveScope = "brief" }: { brief: Brief; className?: string; leaveScope?: "brief" | "workspace" }) {
  const router = useWorkspaceRouter();
  const [action, setAction] = useState<"members" | "leave" | null>(null);
  return <><ActionDropdown className={className} menuLabel={`Modify ${brief.title}`} options={[
    { label: "View brief", icon: "brief", onSelect: () => router.push(briefHref(brief)) },
    { label: "Members & activity", icon: "people", onSelect: () => setAction("members") },
    { label: leaveScope === "brief" ? "Leave brief" : "Leave workspace", icon: "logout", onSelect: () => setAction("leave") },
  ]} />{action === "leave" && <LeaveBriefDialog brief={brief} scope={leaveScope} onClose={() => setAction(null)} />}
    {action === "members" && <BriefPeople brief={brief} initialOpen hideTrigger onClosed={() => setAction(null)} />}
  </>;
}
function BriefActionDialog({ brief, action, onSave, onClose }: { brief: Brief; action: "rename" | "delete"; onSave: (title: string) => Promise<boolean>; onClose: () => void }) {
  const [title, setTitle] = useState(brief.title);
  const [error, setError] = useState("");
  return <DashboardDialog title={action === "rename" ? "Rename brief" : "Delete brief?"} onClose={onClose}><AsyncForm className={styles.form} showPendingStatus={false} onSubmit={async (event) => {
    event.preventDefault();
    if (action === "rename" && !title.trim()) { setError("Give your brief a name."); return; }
    if (!await onSave(title.trim())) { setError("Your change could not be saved. Please try again."); return; }
    onClose();
  }}>{(pending) => <>{action === "rename" ? <><label htmlFor="rename-brief-title">Brief name</label><input id="rename-brief-title" value={title} onChange={(event) => { setTitle(event.target.value); setError(""); }} required maxLength={120} /></> : <p>Delete <strong>{brief.title}</strong>? Its details, notes, attachments, and saved member names will also be removed.</p>}{error && <p className={styles.error} role="alert">{error}</p>}<div className={styles.actions}><Button variant="secondary" disabled={pending} onClick={onClose}>Cancel</Button><Button type="submit" disabled={pending} aria-busy={pending} className={action === "delete" ? styles.deleteButton : undefined}>{pending ? action === "delete" ? "Deleting…" : "Saving…" : action === "rename" ? "Save name" : "Delete brief"}</Button></div></>}</AsyncForm></DashboardDialog>;
}
