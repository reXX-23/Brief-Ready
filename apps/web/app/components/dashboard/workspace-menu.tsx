"use client";

import { useState } from "react";
import { useWorkspaceRouter as useRouter } from "../../../features/workspaces/navigation";
import { ActionDropdown } from "../shared/action-dropdown";
import { AsyncForm } from "../shared/async-form";
import { Button } from "../shared/button";
import DashboardDialog from "./dashboard-dialog";
import { useWorkspace } from "./workspace-store";
import { useLogout } from "../../../features/auth/hooks";
import styles from "./dashboard.module.css";
import { JoinInvitationDialog } from "../../../features/invitations/join-page";

export default function WorkspaceMenu({ collapsed }: { collapsed: boolean }) {
  const router = useRouter();
  const { workspace, workspaces, selectWorkspace, createWorkspace, isSaving } = useWorkspace();
  const [open, setOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const logout = useLogout();
  return <><ActionDropdown variant="workspace" className={collapsed ? styles.workspaceDropdownCompact : undefined}
    menuLabel="Workspace menu"
    label={<><span className={styles.workspaceAvatar}>{workspace.name.charAt(0).toUpperCase()}</span><span className={styles.workspaceIdentity}><span className={styles.workspaceName}>{workspace.name}</span><small>{workspace.accessMembers.length} members</small></span></>}
    menuHeader={<strong>{workspace.name}</strong>}
    options={[
      ...workspaces.map((item) => ({ label: `${item.id === workspace.id ? "✓ " : ""}${item.name}`, icon: "brief" as const, onSelect: () => {
        if (item.id === workspace.id || isSaving) return;
        if (!window.confirm("Switch workspace? Unsaved edits will be discarded.")) return;
        selectWorkspace(item.id); router.push(`/dashboard?workspace=${item.id}`);
      } })),
      { label: "Create workspace", icon: "plus", onSelect: () => { if (!isSaving) setOpen(true); } },
      { label: "Settings", icon: "settings", onSelect: () => router.push("/settings") },
      { label: "Members", icon: "person", onSelect: () => router.push("/settings/members") },
      { label: "Join with link or code", icon: "plus", onSelect: () => { if (!isSaving) setJoining(true); } },
      { label: logout.isPending ? "Logging out…" : "Log out", icon: "logout", onSelect: () => { if (!logout.isPending && !isSaving) logout.mutate(); } },
    ]} />
    {logout.isError && <p role="alert">{logout.error.message}</p>}
    {joining && <JoinInvitationDialog onClose={() => setJoining(false)} onAccepted={() => setJoining(false)} />}
    {open && <DashboardDialog title="Create workspace" onClose={() => setOpen(false)}>
      <AsyncForm className={styles.dialogForm} onSubmit={async () => {
        if (!name.trim()) return;
        const id = await createWorkspace(name.trim());
        if (!id) { setError("Your workspace could not be created. Please try again."); return; }
        setOpen(false); setName(""); setError(""); router.push(`/dashboard?workspace=${id}`);
      }}><label htmlFor="workspace-name">Workspace name</label>
        <input id="workspace-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} />
        <p>You will be the owner. This workspace starts with no briefs or sources.</p>
        {error && <p role="alert">{error}</p>}<Button type="submit" disabled={!name.trim()}>Create workspace</Button>
      </AsyncForm>
    </DashboardDialog>}
  </>;
}
