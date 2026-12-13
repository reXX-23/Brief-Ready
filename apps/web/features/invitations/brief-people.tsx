"use client";

import { useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthUser } from "../auth/hooks";
import { briefInvitationBlockedReason, invitationApi } from "./api";
import type { Brief } from "../../app/components/dashboard/workspace-types";
import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import Icon from "../../app/components/shared/icons";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import styles from "../../app/components/dashboard/brief-members.module.css";
import { ShareDialog } from "./share-button";
import BriefActivityPanel from "./brief-activity";
import BriefPreviewLink from "./brief-preview-link";

function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase(); }

export default function BriefPeople({ brief, compact = false, label = "Members", onContributorsChange, initialOpen = false, hideTrigger = false, onClosed }: { brief: Brief; compact?: boolean; label?: string; onContributorsChange?: (names: string[]) => Promise<boolean>; initialOpen?: boolean; hideTrigger?: boolean; onClosed?: () => void }) {
  const { data: user } = useAuthUser();
  const [open, setOpen] = useState(initialOpen);
  const [inviting, setInviting] = useState(false);
  const [panel, setPanel] = useState<"members" | "activity">("members");
  const carouselId = useId();
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const [names, setNames] = useState((brief.members || []).join("\n"));
  const [error, setError] = useState("");
  const people = useQuery({ queryKey: ["brief-people", user?.id, brief.id], enabled: !!user,
    queryFn: () => invitationApi.people(brief.id), retry: false, staleTime: 30_000,
    refetchInterval: open ? 30_000 : false });
  const count = people.data?.count;
  const invitationBlockedReason = briefInvitationBlockedReason(brief) || people.data?.invitationBlockedReason;
  const canEditContributors = !!onContributorsChange && !!people.data?.members.some((person) => person.userId === user?.id && person.role !== "viewer");
  const preview = people.data?.members.slice(0, compact ? 2 : 3) || [];
  function close() { setOpen(false); onClosed?.(); }
  return <>{!hideTrigger && <button type="button" className={[styles.trigger, compact ? styles.compact : styles.headerTrigger].join(" ")}
    aria-label={`View members for ${brief.title}`} aria-haspopup="dialog" aria-expanded={open || inviting} onClick={() => { setPanel("members"); setOpen(true); void people.refetch(); }}>
    {preview.length ? <span className={styles.avatarStack} aria-hidden="true">{preview.map((person, index) => <span key={person.userId} className={`${styles.avatar} ${styles.smallAvatar} ${styles[`tone${index % 4}`]}`}>{initials(person.name)}</span>)}</span> : <span className={styles.peopleIcon}><Icon name="people" size={19} /></span>}
    {!compact && <span>{label}</span>}<span className={styles.count} aria-label={count === undefined ? (people.isPending ? "Member count loading" : "Member count unavailable") : `${count} members`}>{count ?? (people.isPending ? "…" : "—")}</span>
  </button>}{open && <DashboardDialog title="People with access" onClose={close} showStorageError={false} className={`${styles.dialog} ${styles.peopleDialog}`}>
    <div className={styles.subtitle}><span>{brief.title}</span><span className={styles.role}>{count === undefined ? "Loading…" : `${count} ${count === 1 ? "member" : "members"}`}</span></div>
    <div className={styles.carouselToolbar}>
      <div className={styles.carouselTabs} role="tablist" aria-label="Members and activity" onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const next = event.key === "Home" ? "members" : event.key === "End" ? "activity" : panel === "members" ? "activity" : "members";
        setPanel(next); document.getElementById(`${carouselId}-tab-${next}`)?.focus();
      }}>
        <button type="button" role="tab" id={`${carouselId}-tab-members`} aria-controls={`${carouselId}-members`} aria-selected={panel === "members"} tabIndex={panel === "members" ? 0 : -1} onClick={() => setPanel("members")}><Icon name="people" size={17} />Members{count !== undefined && <span>{count}</span>}</button>
        <button type="button" role="tab" id={`${carouselId}-tab-activity`} aria-controls={`${carouselId}-activity`} aria-selected={panel === "activity"} tabIndex={panel === "activity" ? 0 : -1} onClick={() => setPanel("activity")}><Icon name="activity" size={17} />Activity</button>
      </div>
    </div>
    <div className={styles.carouselViewport} onTouchStart={(event) => {
      if ((event.target as HTMLElement).closest("input,textarea,select,button,a,summary")) { swipe.current = null; return; }
      const touch = event.touches[0]; swipe.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
    }} onTouchEnd={(event) => {
      const touch = event.changedTouches[0], start = swipe.current; swipe.current = null;
      if (!touch || !start) return;
      const x = touch.clientX - start.x, y = touch.clientY - start.y;
      if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.5) setPanel(x < 0 ? "activity" : "members");
    }}>
      <div className={styles.carouselTrack} style={{ transform: `translateX(${panel === "members" ? "0" : "-50%"})` }}>
      <div className={styles.carouselSlide} id={`${carouselId}-members`} role="tabpanel" aria-labelledby={`${carouselId}-tab-members`} aria-hidden={panel !== "members"} inert={panel !== "members"} tabIndex={0}><div className={styles.body}>
      {people.data?.canInvite && people.data.workspaceId && <Button shape="pill" disabled={!!invitationBlockedReason} aria-describedby={invitationBlockedReason ? `${carouselId}-approval` : undefined} onClick={() => { if (invitationBlockedReason) return; setOpen(false); setInviting(true); }}><Icon name="plus" size={17} />Invite member</Button>}
      {invitationBlockedReason && <p id={`${carouselId}-approval`} className={styles.summary} role="status"><Icon name="lock" size={14} /> {invitationBlockedReason}</p>}
      <p className={styles.summary}>People who can view or edit this brief, including workspace members and invited guests.</p>
      {people.data && <BriefPreviewLink briefId={brief.id} />}
      {people.isPending && <p role="status">Loading members…</p>}
      {people.error && <div role="alert"><p className={styles.error}>{people.error.message}</p><Button variant="secondary" onClick={() => { void people.refetch(); }}>Retry members</Button></div>}
      <ul className={styles.people}>{people.data?.members.map((person, index) => <li key={person.userId}>
        <span className={`${styles.avatar} ${styles[`tone${index % 4}`]}`} aria-hidden="true">{initials(person.name)}</span>
        <div className={styles.personInfo}><strong>{person.name}{person.userId === user?.id ? " (you)" : ""}</strong><small>{person.scope === "brief" ? "Invited to this brief" : "Workspace member"}</small></div>
        <span className={styles.role}>{person.role.charAt(0).toUpperCase() + person.role.slice(1)}</span>
      </li>)}</ul>
      {canEditContributors && onContributorsChange && <details className={styles.manage}><summary>Contributor names</summary><p>Display names saved in the brief. Changing them does not grant access.</p>
        <AsyncForm onSubmit={async () => {
          const next = [...new Set(names.split(/[\n,]+/).map((name) => name.trim()).filter(Boolean))];
          if (next.length > 20 || next.some((name) => name.length > 80)) { setError("Use up to 20 names, at most 80 characters each."); return; }
          if (await onContributorsChange(next)) close(); else setError("Contributor names could not be saved.");
        }}>{(pending) => <><label htmlFor={`contributors-${brief.id}`}>Contributor names</label><textarea id={`contributors-${brief.id}`} value={names} onChange={(event) => setNames(event.target.value)} rows={4} maxLength={2000} />
          {error && <p role="alert" className={styles.error}>{error}</p>}<Button type="submit" disabled={pending} aria-busy={pending}>{pending ? "Saving…" : "Save contributors"}</Button></>}
        </AsyncForm>
      </details>}
    </div></div><div className={styles.carouselSlide} id={`${carouselId}-activity`} role="tabpanel" aria-labelledby={`${carouselId}-tab-activity`} aria-hidden={panel !== "activity"} inert={panel !== "activity"} tabIndex={0}><BriefActivityPanel briefId={brief.id} active={open && panel === "activity"} /></div></div></div><footer className={styles.footer}><span><Icon name="people" size={17} />{count === undefined ? "Members" : `${count} ${count === 1 ? "person" : "people"} with access`}</span><button type="button" onClick={close}>Done</button></footer>
  </DashboardDialog>}{inviting && people.data?.workspaceId && <ShareDialog workspaceId={people.data.workspaceId} briefId={brief.id} owner={people.data.isOwner === true} invitationBlockedReason={invitationBlockedReason} onClose={() => { setInviting(false); setOpen(true); }} />}</>;
}
