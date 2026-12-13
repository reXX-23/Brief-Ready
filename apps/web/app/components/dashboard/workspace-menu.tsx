"use client";

import { useState } from "react";
import { useWorkspaceRouter as useRouter } from "../../../features/workspaces/navigation";
import { ActionDropdown } from "../shared/action-dropdown";
import { useWorkspace } from "./workspace-store";
import { useLogout } from "../../../features/auth/hooks";
import styles from "./dashboard.module.css";
import { JoinInvitationDialog } from "../../../features/invitations/join-page";
import { usePlanDialog } from "../../../features/plans/store";

export default function WorkspaceMenu({ collapsed, onNavigate }: { collapsed: boolean; onNavigate?: () => void }) {
  const router = useRouter();
  const { workspace, workspaces, selectWorkspace, isSaving } = useWorkspace();
  const [joining, setJoining] = useState(false);
  const logout = useLogout();
  return <><ActionDropdown variant="workspace" className={collapsed ? styles.workspaceDropdownCompact : undefined}
    menuLabel="Workspace menu"
    menuHeader={<strong>{workspace.name}</strong>}
    label={<><span className={styles.workspaceAvatar}>{workspace.name.charAt(0).toUpperCase()}</span><span className={styles.workspaceIdentity}><span className={styles.workspaceName} title={workspace.name}>Workspace</span><small>{workspace.accessMembers.length} {workspace.accessMembers.length === 1 ? "member" : "members"}</small></span></>}
    options={[
      ...workspaces.filter((item) => item.id !== workspace.id).map((item) => ({ label: item.name, icon: "brief" as const, onSelect: () => {
        if (item.id === workspace.id || isSaving) return;
        if (!window.confirm("Switch workspace? Unsaved edits will be discarded.")) return;
        onNavigate?.(); selectWorkspace(item.id); router.push(`/dashboard?workspace=${item.id}`);
      } })),

      { label: "Members", icon: "person", onSelect: () => { onNavigate?.(); router.push("/settings/members"); } },
      { label: "Join with link or code", icon: "plus", onSelect: () => { if (!isSaving) setJoining(true); } },
      { label: "Settings", icon: "settings", onSelect: () => { onNavigate?.(); router.push("/settings"); } },
      { label: "Plans", icon: "grid", onSelect: () => usePlanDialog.getState().show() },
      { label: logout.isPending ? "Logging out…" : "Log out", icon: "logout", onSelect: () => { if (!logout.isPending && !isSaving) logout.mutate(); } },
    ]} />
    {logout.isError && <p role="alert">{logout.error.message}</p>}
    {joining && <JoinInvitationDialog onClose={() => setJoining(false)} onAccepted={() => setJoining(false)} />}

  </>;
}
