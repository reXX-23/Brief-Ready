"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useAuthUser } from "../auth/hooks";
import { useWorkspaceUi } from "../workspaces/ui-store";
import { invitationApi, type GuestBrief } from "./api";
import type { Brief } from "../../app/components/dashboard/workspace-types";
import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import styles from "./invitations.module.css";

export default function LeaveBriefDialog({ brief, scope, onClose }: { brief: Brief; scope: "brief" | "workspace"; onClose: () => void }) {
  const { data: user } = useAuthUser();
  const client = useQueryClient();
  const router = useRouter();
  const select = useWorkspaceUi((state) => state.select);
  const activeId = useWorkspaceUi((state) => state.activeId);
  const leave = useMutation({ mutationFn: () => invitationApi.leave(brief.id, scope), retry: false, gcTime: 0,
    onSuccess: (result) => {
      onClose();
      if (result.scope === "workspace") {
        select(null); client.removeQueries({ queryKey: ["workspaces", user?.id, "detail", result.workspaceId] });
        client.removeQueries({ queryKey: ["shared-briefs", user?.id] });
        client.removeQueries({ queryKey: ["brief-people", user?.id] });
        client.removeQueries({ queryKey: ["brief-activity", user?.id] });
      }
      client.setQueryData<GuestBrief[]>(["shared-briefs", user?.id, "guest-list"], (current) => current?.filter((item) => item.id !== brief.id));
      client.removeQueries({ queryKey: ["shared-briefs", user?.id, brief.id] });
      client.removeQueries({ queryKey: ["brief-people", user?.id, brief.id] });
      client.removeQueries({ queryKey: ["brief-activity", user?.id, brief.id] });
      void client.invalidateQueries({ queryKey: ["workspaces", user?.id] });
      void client.invalidateQueries({ queryKey: ["shared-briefs", user?.id] });
      router.replace(`/dashboard/briefs${result.scope === "brief" && activeId ? `?workspace=${activeId}` : ""}`);
    } });
  return <DashboardDialog title={scope === "workspace" ? "Leave workspace?" : "Leave this brief?"} onClose={() => { if (!leave.isPending) onClose(); }} showStorageError={false}>
    <AsyncForm className={styles.form} onSubmit={async () => { await leave.mutateAsync().catch(() => undefined); }}>
      <p>{scope === "workspace" ? "You will lose access to this workspace and all of its briefs, including any individual brief invitations you accepted there." : `You will lose access to “${brief.title}” and its files. You will need a new invitation to rejoin.`}</p>
      <p>The brief and other members remain.</p>
      {leave.error && <p role="alert" className={styles.error}>{leave.error.message}</p>}
      <div className={styles.actions}><Button variant="secondary" disabled={leave.isPending} onClick={onClose}>Cancel</Button><Button type="submit" aria-busy={leave.isPending} disabled={leave.isPending}>{leave.isPending ? "Leaving…" : scope === "workspace" ? "Leave workspace" : "Leave brief"}</Button></div>
    </AsyncForm>
  </DashboardDialog>;
}
