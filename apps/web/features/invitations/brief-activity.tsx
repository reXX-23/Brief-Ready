"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuthUser } from "../auth/hooks";
import { invitationApi, type BriefActivity } from "./api";
import Icon from "../../app/components/shared/icons";
import styles from "../../app/components/dashboard/brief-members.module.css";

const descriptions: Record<BriefActivity["action"], string> = {
  created: "created the brief", updated: "updated the brief", invited: "created an invitation",
  joined: "joined the brief", revoked_invitation: "Invitation revoked", left_brief: "left the brief", left_workspace: "left the workspace",
};

export default function BriefActivityPanel({ briefId, active = true }: { briefId: string; active?: boolean }) {
  const { data: user } = useAuthUser();
  const activity = useQuery({ queryKey: ["brief-activity", user?.id, briefId], enabled: !!user && active,
    queryFn: () => invitationApi.activity(briefId), retry: false, staleTime: 10_000, refetchInterval: active ? 30_000 : false });
  return <aside className={styles.activityPanel} aria-label="Brief activity"><div className={styles.activityTitle}><Icon name="activity" size={18} /><h3>Activity</h3></div>
    <p className={styles.summary}>Latest 100 updates, invitations, and membership changes.</p>
    {activity.isPending && <p role="status">Loading activity…</p>}
    {activity.error && <div><p role="alert" className={styles.error}>{activity.error.message}</p><button type="button" onClick={() => { void activity.refetch(); }}>Retry activity</button></div>}
    {activity.data?.length === 0 && <p className={styles.summary}>No activity has been recorded yet.</p>}
    <ol className={styles.timeline}>{activity.data?.map((event) => <li key={event.id}>
      <span className={styles.activityDot}><Icon name={event.action === "updated" ? "compose" : event.action.startsWith("left") ? "logout" : "people"} size={16} /></span>
      <div className={styles.event}><p>{event.actor && <strong>{event.actor} </strong>}{descriptions[event.action]}</p><time dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString()}</time></div>
    </li>)}</ol>
  </aside>;
}
