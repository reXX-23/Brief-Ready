"use client";

import { useRouter } from "next/navigation";
import { ActionDropdown } from "../shared/action-dropdown";
import { getWorkspaceMembers } from "./workspace-members";
import { useWorkspace } from "./workspace-store";
import styles from "./dashboard.module.css";
import { useLogout } from "../../../features/auth/hooks";
import { useSetupProfile } from "../../../features/setup/hooks";

export default function WorkspaceMenu({ collapsed }: { collapsed: boolean }) {
  const router = useRouter();
  const { workspace } = useWorkspace();
  const logout = useLogout();
  const { data: profile } = useSetupProfile();
  const workspaceName = profile?.workspace || workspace.name;
  return <>
    <ActionDropdown
      variant="workspace"
      className={collapsed ? styles.workspaceDropdownCompact : undefined}
      menuLabel="Workspace menu"
      label={<><span className={styles.workspaceAvatar}>{workspaceName.charAt(0).toUpperCase()}</span><span className={styles.workspaceIdentity}><span className={styles.workspaceName}>{workspaceName}</span><small>Personal workspace</small></span></>}
      menuHeader={<><strong>{workspaceName}</strong><span>Personal workspace &middot; {getWorkspaceMembers(workspace).length} members</span></>}
      options={[
        { label: "Settings", icon: "settings", onSelect: () => router.push("/settings") },
        { label: "Members", icon: "person", onSelect: () => router.push("/settings/members") },
        { label: logout.isPending ? "Logging out…" : "Log out", icon: "logout", onSelect: () => { if (!logout.isPending) logout.mutate(); } },
      ]}
    />
    {logout.isError && <p role="alert">{logout.error.message}</p>}
  </>;
}

