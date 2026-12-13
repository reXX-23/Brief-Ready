"use client";

import { useState } from "react";
import { useAuthUser } from "../auth/hooks";
import { useWorkspace } from "../../app/components/dashboard/workspace-store";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import { Table } from "../../app/components/shared/table";
import styles from "./settings.module.css";
import ShareButton from "../invitations/share-button";
import { usePlanDialog } from "../plans/store";
import { useAccountPlan } from "../plans/hooks";
import { plansApi } from "../plans/api";
import DeleteAccountSection from "./delete-account-section";

export default function SettingsPage({ section }: { section: "general" | "members" | "data" }) {
  const { workspace, renameWorkspace } = useWorkspace();
  const { data: user } = useAuthUser();
  const [name, setName] = useState(workspace.name);
  const [message, setMessage] = useState("");
  const account = useAccountPlan();
  const role = workspace.accessMembers.find((member) => member.userId === user?.id)?.role;
  const canManage = role === "owner" || role === "admin";
  return <section className={styles.page}><header className={styles.heading}>
    <h1>{section === "general" ? "Workspace settings" : section === "members" ? "Workspace members" : "Workspace data"}</h1><p>{workspace.name}</p>
  </header>{section === "general" && <div className={styles.planSummary}><div><strong>{account.data?.plan === "free" ? "Free plan" : account.data ? `${account.data.plan.charAt(0).toUpperCase()}${account.data.plan.slice(1)} plan` : "Your plan"}</strong><p>See what’s included and what’s coming next.</p></div><Button variant="secondary" shape="pill" onClick={() => usePlanDialog.getState().show()}>View plans</Button></div>}<section className={styles.card}>
    {section === "general" ? <AsyncForm onSubmit={async () => {
      if (await renameWorkspace(name.trim())) setMessage("Workspace updated.");
    }}>{(pending) => <><label className={styles.field} htmlFor="settings-name">Workspace name
      <input id="settings-name" value={name} onChange={(event) => { setName(event.target.value); setMessage(""); }} required maxLength={80} disabled={!canManage} />
    </label><footer className={styles.formFooter}><Button type="submit" aria-busy={pending} disabled={pending || !canManage || !name.trim() || name.trim() === workspace.name}>{pending ? "Saving…" : "Save changes"}</Button></footer>
    {!canManage && <p>Only workspace owners and admins can rename this workspace.</p>}
    <p role="status">{message}</p></>}</AsyncForm> : section === "members" ? <>
      <div className={styles.membersHeader}>
        <div><div className={styles.membersTitle}><h2>People with access</h2><span>{workspace.accessMembers.length}</span></div>
          <p>Manage who can access {workspace.name}.</p></div>
        {canManage && <ShareButton workspaceId={workspace.id} owner={role === "owner"} />}
      </div>
      <div className={styles.membersTable}><Table caption="Workspace account memberships"><thead><tr><th>Account</th><th>Role</th></tr></thead><tbody>
        {workspace.accessMembers.map((member) => {
          const isYou = member.userId === user?.id;
          const account = (isYou ? user.email : null) || member.userId;
          return <tr key={member.userId}><td><div className={styles.accountIdentity}><span className={styles.memberAvatar} aria-hidden="true">{account.slice(0, 2).toUpperCase()}</span><span className={styles.accountName}>{account}{isYou && <small>You</small>}</span></div></td><td><span className={styles.roleBadge}>{member.role}</span></td></tr>;
        })}
      </tbody></Table></div>
      <p className={styles.membersHint}>Brief-only guests can access their shared briefs and are listed separately from workspace members.</p>
    </> : <><h2>Download workspace data</h2><p>Your briefs and sources are saved in your workspace database. Attachment preview links in an export expire; the files remain in private storage.</p>
      <Button onClick={async () => {
        if (!account.allow("export")) return;
        try { await plansApi.require("export"); } catch { return; }
        const url = URL.createObjectURL(new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), workspace }, null, 2)], { type: "application/json" }));
        const link = document.createElement("a"); link.href = url; link.download = `briefready-${workspace.id}.json`; link.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }}>Download workspace data</Button></>}
  </section>{section === "general" && <DeleteAccountSection />}</section>;
}
