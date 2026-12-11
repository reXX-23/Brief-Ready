"use client";

import { useRouter } from "next/navigation";
import { ActionDropdown } from "../shared/action-dropdown";
import { getWorkspaceMembers } from "./workspace-members";
import { useWorkspace } from "./workspace-store";
import styles from "./dashboard.module.css";

export default function WorkspaceMenu({ collapsed }: { collapsed: boolean }) {
  const router = useRouter();
  const { workspace } = useWorkspace();
  return <>
    <ActionDropdown
      variant="workspace"
      className={collapsed ? styles.workspaceDropdownCompact : undefined}
      menuLabel="Workspace menu"
      label={<><span className={styles.workspaceAvatar}>{workspace.name.charAt(0).toUpperCase()}</span><span className={styles.workspaceIdentity}><span className={styles.workspaceName}>{workspace.name}</span><small>Personal workspace</small></span></>}
      menuHeader={<><strong>{workspace.name}</strong><span>Personal workspace &middot; {getWorkspaceMembers(workspace).length} members</span></>}
      options={[
        { label: "Settings", icon: "settings", onSelect: () => router.push("/settings") },
        { label: "Members", icon: "person", onSelect: () => router.push("/settings/members") },
        { label: "Log out", icon: "logout", onSelect: () => router.replace("/welcome") },
      ]}
    />
  </>;
}

