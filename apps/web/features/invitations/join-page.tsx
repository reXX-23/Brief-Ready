"use client";

import { useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuthUser } from "../auth/hooks";
import { useWorkspaceUi } from "../workspaces/ui-store";
import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import { invitationApi } from "./api";
import InvitationSignIn from "./sign-in";
import NewBriefButton from "../../app/components/dashboard/new-brief-button";
import styles from "./invitations.module.css";

const readToken = () => new URLSearchParams(window.location.hash.slice(1)).get("token") || "";
const emptyToken = () => "";
function subscribeToken(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

export default function JoinPage() {
  const token = useSyncExternalStore(subscribeToken, readToken, emptyToken);
  const router = useRouter();
  return <main className={styles.page}><h1>BriefReady invitation</h1>
    <JoinInvitationDialog key={token} token={token} onClose={() => router.replace("/shared-briefs")} />
  </main>;
}

export function JoinInvitationButton() {
  const [open, setOpen] = useState(false);
  return <><NewBriefButton label="Join Brief" onClick={() => setOpen(true)} />
    {open && <JoinInvitationDialog onClose={() => setOpen(false)} onAccepted={() => setOpen(false)} />}</>;
}

function invitationSecret(value: string): { secret: string; method: "link" | "code" } {
  const input = value.trim();
  try {
    const url = new URL(input);
    const token = new URLSearchParams(url.hash.slice(1)).get("token");
    if (["http:", "https:"].includes(url.protocol) && url.pathname === "/invitations" && token) return { secret: token, method: "link" };
  } catch { /* A code is not a URL. */ }
  return { secret: input, method: "code" };
}

export function JoinInvitationDialog({ token = "", onClose, onAccepted }: { token?: string; onClose: () => void; onAccepted?: () => void }) {
  const { data: user, isPending } = useAuthUser();
  const [input, setInput] = useState("");
  const [useCode, setUseCode] = useState(false);
  const router = useRouter();
  const client = useQueryClient();
  const selectWorkspace = useWorkspaceUi((state) => state.select);
  const activeWorkspaceId = useWorkspaceUi((state) => state.activeId);
  const accept = useMutation({
    mutationFn: () => {
      const invitation = token && !useCode ? { secret: token, method: "link" as const } : invitationSecret(input);
      return invitationApi.accept(invitation.secret, invitation.method);
    }, gcTime: 0,
    onSuccess: (result) => {
      void client.invalidateQueries({ queryKey: ["workspaces", user?.id] });
      void client.invalidateQueries({ queryKey: ["shared-briefs", user?.id] });
      void client.invalidateQueries({ queryKey: ["brief-people", user?.id] });
      if (result.scope === "workspace") selectWorkspace(result.workspaceId);
      onAccepted?.();
      router.replace(result.scope === "brief" ? `/dashboard/briefs${activeWorkspaceId ? `?workspace=${activeWorkspaceId}` : ""}` : `/dashboard?workspace=${result.workspaceId}`);
    },
  });
  return <DashboardDialog title="Join with link or code" showStorageError={false} onClose={() => { if (!accept.isPending) onClose(); }}>
    {isPending ? <p role="status" className={styles.form}>Checking your session…</p> : !user ? <div className={styles.form}><InvitationSignIn /></div> : <>
      <AsyncForm className={styles.form} onSubmit={async () => { await accept.mutateAsync().catch(() => undefined); }}>
        <p>Signed in as {user.email}. Paste an invitation link or enter its unique code to join.</p>
        {token && !useCode ? <p>Your invitation link is ready to accept.</p> : <label>Invitation link or code<input value={input} onChange={(event) => { setInput(event.target.value); accept.reset(); }} placeholder="Paste a link or XXXX-XXXX-XXXX-XXXX" required minLength={12} maxLength={2048} autoComplete="off" autoCapitalize="off" spellCheck={false} /></label>}
        <Button type="submit" aria-busy={accept.isPending} disabled={accept.isPending || (!(token && !useCode) && !input.trim())}>{accept.isPending ? "Joining…" : "Accept invitation"}</Button>
        {token && !useCode && <Button variant="text" onClick={() => { setUseCode(true); accept.reset(); }}>Use a different link or code</Button>}
        {accept.error && <p role="alert" className={styles.error}>{accept.error.message}</p>}
      </AsyncForm>
    </>}
  </DashboardDialog>;
}
