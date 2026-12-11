"use client";

import { useState } from "react";
import { useAuthUser } from "../auth/hooks";
import { useWorkspace } from "../../app/components/dashboard/workspace-store";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import { Table } from "../../app/components/shared/table";
import styles from "./settings.module.css";
import ShareButton from "../invitations/share-button";

export default function SettingsPage({ section }: { section: "general" | "members" | "data" }) {
  const { workspace, renameWorkspace } = useWorkspace();
  const { data: user } = useAuthUser();
  const [name, setName] = useState(workspace.name);
  const [message, setMessage] = useState("");
  const role = workspace.accessMembers.find((member) => member.userId === user?.id)?.role;
  const canManage = role === "owner" || role === "admin";
  return <section className={styles.page}><header className={styles.heading}>
    <h1>{section === "general" ? "Workspace settings" : section === "members" ? "Workspace members" : "Workspace data"}</h1><p>{workspace.name}</p>
  </header><section className={styles.card}>
    {section === "general" ? <AsyncForm onSubmit={async () => {
      if (await renameWorkspace(name.trim())) setMessage("Workspace updated.");
    }}><label className={styles.field} htmlFor="settings-name">Workspace name
      <input id="settings-name" value={name} onChange={(event) => { setName(event.target.value); setMessage(""); }} required maxLength={80} disabled={!canManage} />
    </label><footer className={styles.formFooter}><Button type="submit" disabled={!canManage || !name.trim() || name.trim() === workspace.name}>Save changes</Button></footer>
    {!canManage && <p>Only workspace owners and admins can rename this workspace.</p>}
    <p role="status">{message}</p></AsyncForm> : section === "members" ? <>
      <p>These accounts have access to this workspace. Brief-only guests do not become workspace members.</p>
      {canManage && <ShareButton workspaceId={workspace.id} owner={role === "owner"} />}
      <Table caption="Workspace account memberships"><thead><tr><th>Account</th><th>Role</th></tr></thead><tbody>
        {workspace.accessMembers.map((member) => <tr key={member.userId}><td>{member.userId === user?.id ? user.email : member.userId}</td><td>{member.role}</td></tr>)}
      </tbody></Table>
    </> : <><h2>Download workspace data</h2><p>Your briefs and sources are saved in your workspace database. Attachment preview links in an export expire; the files remain in private storage.</p>
      <Button onClick={() => {
        const url = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), workspace }, null, 2)], { type: "application/json" }));
        const link = document.createElement("a"); link.href = url; link.download = `briefready-${workspace.id}.json`; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Download workspace data</Button></>}
  </section></section>;
}
