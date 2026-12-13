"use client";

import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import { useAuthUser } from "../auth/hooks";
import { invitationApi, type InvitationInput } from "./api";
import styles from "./invitations.module.css";
import Icon from "../../app/components/shared/icons";
import BriefPreviewLink from "./brief-preview-link";

export default function ShareButton({ workspaceId, briefId, owner = false, invitationBlockedReason }: { workspaceId: string; briefId?: string; owner?: boolean; invitationBlockedReason?: string | null }) {
  const [open, setOpen] = useState(false);
  return <><Button variant="primary" shape="pill" className={styles.shareButton} disabled={!!invitationBlockedReason} title={invitationBlockedReason ?? undefined} onClick={() => setOpen(true)}><Icon name="share" size={17} />{briefId ? "Share brief" : "Invite members"}</Button>
    {open && <ShareDialog workspaceId={workspaceId} briefId={briefId} owner={owner} invitationBlockedReason={invitationBlockedReason} onClose={() => setOpen(false)} />}</>;
}

export function ShareDialog({ workspaceId, briefId, owner, invitationBlockedReason, onClose }: { workspaceId: string; briefId?: string; owner: boolean; invitationBlockedReason?: string | null; onClose: () => void }) {
  const resultId = useId();
  const { data: user } = useAuthUser();
  const client = useQueryClient();
  const [method, setMethod] = useState<InvitationInput["method"]>("link");
  const [role, setRole] = useState("viewer");
  const [hours, setHours] = useState(24);
  const [copied, setCopied] = useState(false);
  const key = ["invitations", user?.id, workspaceId];
  const list = useQuery({ queryKey: key, queryFn: () => invitationApi.list(workspaceId), retry: false });
  const create = useMutation({ mutationKey: ["invitation-create", user?.id, workspaceId], gcTime: 0, mutationFn: invitationApi.create, onSuccess: () => { void client.invalidateQueries({ queryKey: key }); } });
  const revoke = useMutation({ mutationFn: invitationApi.revoke, onSuccess: () => { create.reset(); void client.invalidateQueries({ queryKey: key }); } });
  const busy = create.isPending || revoke.isPending;
  const value = create.data?.code || create.data?.link;
  const invitations = list.data?.filter((item) => item.brief_id === (briefId || null)) || [];
  return <DashboardDialog title={briefId ? "Share this brief" : "Invite to workspace"} onClose={() => { if (!busy) onClose(); }} showStorageError={false} className={styles.shareDialog}>
    <div className={styles.shareBody}>
    <div className={styles.scopeNote}><span className={styles.scopeIcon}><Icon name="lock" size={18} /></span><div><strong>{briefId ? "Only this brief" : "Workspace access"}</strong><p>{briefId ? "Guests access only this brief and its files. Other briefs stay private." : "Choose the access each invited member will have."}</p></div></div>
    <AsyncForm className={`${styles.form} ${styles.shareForm}`} onSubmit={async () => {
      if (invitationBlockedReason) return;
      setCopied(false);
      await create.mutateAsync({ workspaceId, briefId, scope: briefId ? "brief" : "workspace", method, role, expiresInHours: hours }).catch(() => undefined);
    }}>
      <label>Invitation method<select value={method} onChange={(event) => { setMethod(event.target.value as InvitationInput["method"]); create.reset(); }} disabled={busy}>
        <option value="link">Copy invitation link</option><option value="code">Create invitation code</option>
      </select></label>
      <div className={styles.shareFields}><label>Access role<select value={role} onChange={(event) => setRole(event.target.value)} disabled={busy}><option value="viewer">Viewer</option><option value="editor">Editor</option>{!briefId && owner && <option value="admin">Admin</option>}</select></label>
      <label>Expires in<select value={hours} onChange={(event) => setHours(Number(event.target.value))} disabled={busy}><option value={1}>1 hour</option><option value={24}>24 hours</option><option value={168}>7 days</option></select></label></div>
      <Button type="submit" shape="pill" className={styles.shareButton} aria-busy={create.isPending} disabled={busy || !!invitationBlockedReason}><Icon name="plus" size={16} />{create.isPending ? "Creating…" : "Create invitation"}</Button>
      {invitationBlockedReason && <p className={styles.error} role="status">{invitationBlockedReason}</p>}
      {create.error && <p className={styles.error} role="alert">{create.error.message}</p>}
      {create.data && <div className={`${styles.result} ${styles.shareResult}`} role="status">
        <label htmlFor={resultId}>{create.data.code ? "Invitation code" : "Invitation link"}</label><div className={styles.copyRow}><input id={resultId} readOnly value={value || ""} onFocus={(event) => event.target.select()} /><Button variant="secondary" shape="pill" onClick={async () => { try { await navigator.clipboard.writeText(value || ""); setCopied(true); } catch { setCopied(false); } }}>{copied ? "Copied" : "Copy"}</Button></div>
        <p>Single use. Copy it before closing. Any signed-in person with this invitation can accept.</p>
      </div>}
    </AsyncForm>
    {briefId && <BriefPreviewLink briefId={briefId} />}
    <section className={styles.invitationHistory} aria-label="Invitations"><div className={styles.historyHeading}><h3>Invitations</h3><span>{invitations.length}</span></div>
      {list.isPending && <p className={styles.historyHint} role="status">Loading invitations…</p>}
      {list.error && <p className={styles.error} role="alert">{list.error.message}</p>}
      {!list.isPending && !list.error && !invitations.length && <p className={styles.historyHint}>No invitations yet. Create a link or code to get started.</p>}
      <ul className={styles.invitationList}>{invitations.map((item) => <li key={item.id}>
        <span className={styles.invitationIcon}><Icon name={item.method === "code" ? "grid" : "share"} size={17} /></span>
        <div className={styles.invitationInfo}><strong>{item.email || (item.method === "code" ? "Invitation code" : "Invitation link")}</strong><span>{item.role.charAt(0).toUpperCase() + item.role.slice(1)} access{!item.accepted_at && !item.revoked_at && <> · Expires <time dateTime={item.expires_at}>{new Date(item.expires_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time></>}</span></div>
        {item.accepted_at || item.revoked_at ? <span className={`${styles.invitationStatus} ${item.accepted_at ? styles.accepted : ""}`}>{item.accepted_at ? "Accepted" : "Revoked"}</span> : (owner || item.role !== "admin") && <button type="button" className={styles.revokeButton} aria-busy={revoke.isPending && revoke.variables === item.id} disabled={busy} onClick={() => revoke.mutate(item.id)}>{revoke.isPending && revoke.variables === item.id ? "Revoking…" : "Revoke"}</button>}
      </li>)}</ul>{revoke.error && <p className={styles.error} role="alert">{revoke.error.message}</p>}
    </section></div>
    <footer className={styles.shareFooter}><span><Icon name="lock" size={14} />Private access</span><Button variant="primary" shape="pill" className={styles.shareButton} disabled={busy} onClick={onClose}>Done</Button></footer>
  </DashboardDialog>;
}
