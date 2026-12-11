"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import { useAuthUser } from "../auth/hooks";
import { invitationApi, type InvitationInput } from "./api";
import styles from "./invitations.module.css";
import Icon from "../../app/components/shared/icons";

export default function ShareButton({ workspaceId, briefId, owner = false }: { workspaceId: string; briefId?: string; owner?: boolean }) {
  const [open, setOpen] = useState(false);
  return <><Button variant="primary" shape="pill" className={styles.shareButton} onClick={() => setOpen(true)}><Icon name="share" size={17} />{briefId ? "Share brief" : "Invite members"}</Button>
    {open && <ShareDialog workspaceId={workspaceId} briefId={briefId} owner={owner} onClose={() => setOpen(false)} />}</>;
}

export function ShareDialog({ workspaceId, briefId, owner, onClose }: { workspaceId: string; briefId?: string; owner: boolean; onClose: () => void }) {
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
  return <DashboardDialog title={briefId ? "Share this brief" : "Invite to workspace"} onClose={() => { if (!busy) onClose(); }} showStorageError={false}>
    <AsyncForm className={styles.form} onSubmit={async () => {
      setCopied(false);
      await create.mutateAsync({ workspaceId, briefId, scope: briefId ? "brief" : "workspace", method, role, expiresInHours: hours }).catch(() => undefined);
    }}>
      <p>{briefId ? "Guests can access only this brief and its files. They will not become workspace members." : "Members can access this workspace according to their assigned role."}</p>
      <label>Invitation method<select value={method} onChange={(event) => { setMethod(event.target.value as InvitationInput["method"]); create.reset(); }} disabled={busy}>
        <option value="link">Copy invitation link</option><option value="code">Create invitation code</option>
      </select></label>
      <label>Access role<select value={role} onChange={(event) => setRole(event.target.value)} disabled={busy}><option value="viewer">Viewer</option><option value="editor">Editor</option>{!briefId && owner && <option value="admin">Admin</option>}</select></label>
      <label>Expires in<select value={hours} onChange={(event) => setHours(Number(event.target.value))} disabled={busy}><option value={1}>1 hour</option><option value={24}>24 hours</option><option value={168}>7 days</option></select></label>
      <Button type="submit" disabled={busy}>{create.isPending ? "Creating invitation…" : "Create invitation"}</Button>
      {create.error && <p className={styles.error} role="alert">{create.error.message}</p>}
      {create.data && <div className={styles.result} role="status">
        <label>{create.data.code ? "Invitation code" : "Invitation link"}<input readOnly value={value || ""} onFocus={(event) => event.target.select()} /></label>
        <Button variant="secondary" onClick={async () => { try { await navigator.clipboard.writeText(value || ""); setCopied(true); } catch { setCopied(false); } }}>{copied ? "Copied" : "Copy"}</Button>
        <p>Single use. Shown only now; create a new invitation if you lose it. Any signed-in person with this invitation can accept.</p>
      </div>}
    </AsyncForm>
    <div className={styles.form}><h3>Invitations</h3>{list.error && <p role="alert">{list.error.message}</p>}
      <ul className={styles.list}>{list.data?.filter((item) => item.brief_id === (briefId || null)).map((item) => <li key={item.id}>
        <span>{item.email || `Anyone with the ${item.method}`} · {item.role}<br /><small>{item.accepted_at ? "Accepted" : item.revoked_at ? "Revoked" : `Expires ${new Date(item.expires_at).toLocaleString()}`}</small></span>
        {!item.accepted_at && !item.revoked_at && (owner || item.role !== "admin") && <Button variant="text" disabled={busy} onClick={() => revoke.mutate(item.id)}>Revoke</Button>}
      </li>)}</ul>{revoke.error && <p className={styles.error} role="alert">{revoke.error.message}</p>}
    </div>
  </DashboardDialog>;
}
