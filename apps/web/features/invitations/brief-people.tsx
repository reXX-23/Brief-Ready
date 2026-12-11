"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuthUser } from "../auth/hooks";
import { invitationApi } from "./api";
import type { Brief } from "../../app/components/dashboard/workspace-types";
import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import Icon from "../../app/components/shared/icons";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import styles from "../../app/components/dashboard/brief-members.module.css";

function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase(); }

export default function BriefPeople({ brief, compact = false, onContributorsChange }: { brief: Brief; compact?: boolean; onContributorsChange?: (names: string[]) => Promise<boolean> }) {
  const { data: user } = useAuthUser();
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState((brief.members || []).join("\n"));
  const [error, setError] = useState("");
  const people = useQuery({ queryKey: ["brief-people", user?.id, brief.id], enabled: !!user,
    queryFn: () => invitationApi.people(brief.id), retry: false, staleTime: 30_000,
    refetchInterval: open ? 30_000 : false });
  const count = people.data?.count;
  const canEditContributors = !!onContributorsChange && !!people.data?.members.some((person) => person.userId === user?.id && person.role !== "viewer");
  const preview = people.data?.members.slice(0, compact ? 2 : 3) || [];
  return <><button type="button" className={[styles.trigger, compact ? styles.compact : styles.headerTrigger].join(" ")}
    aria-label={`View members for ${brief.title}`} aria-haspopup="dialog" onClick={() => { setOpen(true); void people.refetch(); }}>
    {preview.length ? <span className={styles.avatarStack} aria-hidden="true">{preview.map((person, index) => <span key={person.userId} className={`${styles.avatar} ${styles.smallAvatar} ${styles[`tone${index % 4}`]}`}>{initials(person.name)}</span>)}</span> : <span className={styles.peopleIcon}><Icon name="people" size={19} /></span>}
    {!compact && <span>Members</span>}<span className={styles.count} aria-label={count === undefined ? "Member count loading" : `${count} members`}>{count ?? (people.isPending ? "…" : "—")}</span>
  </button>{open && <DashboardDialog title="People with access" onClose={() => setOpen(false)} showStorageError={false} className={styles.dialog}>
    <div className={styles.subtitle}><span>{brief.title}</span><span className={styles.role}>{count === undefined ? "Loading…" : `${count} ${count === 1 ? "member" : "members"}`}</span></div>
    <div className={styles.body}>
      <p className={styles.summary}>Workspace members and invited guests who can access this brief. This count shows access, not online activity.</p>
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
          if (await onContributorsChange(next)) setOpen(false); else setError("Contributor names could not be saved.");
        }}><label htmlFor={`contributors-${brief.id}`}>Contributor names</label><textarea id={`contributors-${brief.id}`} value={names} onChange={(event) => setNames(event.target.value)} rows={4} maxLength={2000} />
          {error && <p role="alert" className={styles.error}>{error}</p>}<Button type="submit">Save contributors</Button>
        </AsyncForm>
      </details>}
    </div><footer className={styles.footer}><span><Icon name="people" size={17} />{count === undefined ? "Members" : `${count} people with access`}</span><button type="button" onClick={() => setOpen(false)}>Done</button></footer>
  </DashboardDialog>}</>;
}
