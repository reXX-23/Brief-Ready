"use client";

import { useState } from "react";
import DashboardDialog from "./dashboard-dialog";
import { Button } from "../shared/button";
import { demoPeople, demoActivity } from "./brief-members-demo";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control";
import Icon from "./icons";
import type { Brief } from "./workspace-store";
import styles from "./brief-members.module.css";

type Person = { name: string; role: string; detail: string; online?: boolean };

function initials(name: string) { return name.trim().split(/\s+/).slice(0, 2).map((part) => part.charAt(0)).join("").toUpperCase(); }
function Avatar({ name, online, small = false }: { name: string; online?: boolean; small?: boolean }) {
  const tone = name.split("").reduce((sum, character) => sum + character.charCodeAt(0), 0) % 4;
  return <span aria-hidden="true" className={`${styles.avatar} ${styles[`tone${tone}`]} ${small ? styles.smallAvatar : ""}`}>{initials(name)}{online !== undefined && <i className={online ? styles.online : styles.offline} />}</span>;
}

export default function BriefMembers({ brief, onSave, label, className, compact = false }: { compact?: boolean; brief: Brief; onSave: (members: string[]) => boolean; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const count = brief.members?.length ?? 0;
  const demo = !compact && count === 0;
  const people = demo ? demoPeople.map((person) => person.name) : brief.members ?? [];
  return <><button type="button" className={[styles.trigger, compact ? styles.compact : styles.headerTrigger, compact && count === 0 && styles.emptyTrigger, className].filter(Boolean).join(" ")} aria-label={`Edit members for ${brief.title}`} aria-haspopup="dialog" title={demo ? "Preview demo members and activity" : brief.members?.join(", ") || "Add members"} onClick={() => setOpen(true)}>
    {people.length ? <span className={styles.avatarStack}>{people.slice(0, 3).map((name) => <Avatar key={name} name={name} small />)}</span> : <Icon name="person" size={17} />}
    {compact ? people.length > 0 && <span className={styles.count}>{count > 3 ? `+${count - 3}` : count}</span> : <><span>{label || "Members"}</span><span className={styles.count}>{people.length}</span>{demo && <span className={styles.demoTag}>Demo</span>}<Icon name="chevron" size={14} /></>}
  </button>{open && <MembersDialog brief={brief} onSave={onSave} onClose={() => setOpen(false)} />}</>;
}

function MembersDialog({ brief, onSave, onClose }: { brief: Brief; onSave: (members: string[]) => boolean; onClose: () => void }) {
  const [demo, setDemo] = useState(!brief.members?.length);
  const [view, setView] = useState<"members" | "activity">("members");
  const [query, setQuery] = useState("");
  const [names, setNames] = useState(() => (brief.members ?? []).join("\n"));
  const [error, setError] = useState("");
  const people: Person[] = demo ? demoPeople : (brief.members ?? []).map((name) => ({ name, role: "Member", detail: "Project member" }));
  const term = query.trim().toLowerCase();
  const filtered = people.filter((person) => `${person.name} ${person.role} ${person.detail}`.toLowerCase().includes(term));

  return <DashboardDialog title="People & activity" onClose={onClose} className={styles.dialog}>
    <div className={styles.subtitle}><span>{brief.title}</span><button type="button" onClick={() => { setDemo(!demo); setQuery(""); }}>{demo ? "Use my members" : "View demo"}</button></div>
    <div className={styles.body}>
      {demo && <div className={styles.demoNotice}><span className={styles.demoTag}>Demo preview</span><p>Sample people and activity to explore the experience.</p></div>}
      <div className={styles.tabs}><SegmentedControl label="Members dialog view"><SegmentedControlItem label="Members" icon="person" active={view === "members"} onClick={() => setView("members")} /><SegmentedControlItem label="Activity" icon="workflow" active={view === "activity"} onClick={() => setView("activity")} /></SegmentedControl><span className={styles.summary}>{demo ? "4 sample members" : `${people.length} members`}</span></div>
      {view === "members" ? <>
        <label className={styles.search}><Icon name="search" size={17} /><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a person..." aria-label="Find members" /></label>
        <div className={styles.listHeading}><span>{demo ? "People with access" : "Project members"}</span>{demo && <span><i />2 online in demo</span>}</div>
        {filtered.length ? <ul className={styles.people}>{filtered.map((person) => <li key={person.name}><Avatar name={person.name} online={person.online} /><span className={styles.personInfo}><strong>{person.name}</strong><small>{person.detail}</small></span><span className={styles.role}>{person.role}</span></li>)}</ul> : <div className={styles.empty}><Icon name="person" size={25} /><strong>{term ? "No matching members" : "Your project team starts here"}</strong><p>{term ? "Try another name or role." : "Add the names of the people involved in this brief below."}</p></div>}
        {!demo && <details className={styles.manage}><summary><Icon name="compose" size={16} />Manage members<Icon name="chevron" size={14} /></summary><form onSubmit={(event) => {
          event.preventDefault();
          const members = [...new Set(names.split(/[\n,]+/).map((name) => name.trim()).filter(Boolean))];
          if (members.length > 20 || members.some((name) => name.length > 80)) { setError("Use up to 20 names, with no more than 80 characters each."); return; }
          if (!onSave(members)) { setError("Members could not be saved. Please try again."); return; }
          onClose();
        }}><label htmlFor="brief-members">Member names</label><textarea id="brief-members" value={names} onChange={(event) => { setNames(event.target.value); setError(""); }} placeholder="One name per line" rows={4} maxLength={2000} aria-describedby="member-help" /><small id="member-help">Up to 20 names, separated by new lines or commas. Saved with this brief in your browser.</small>{error && <p className={styles.error} role="alert">{error}</p>}<Button type="submit" className={styles.saveButton}><Icon name="check" size={16} />Save members</Button></form></details>}
      </> : <section className={styles.activity} aria-label="Member activity"><div className={styles.listHeading}><span>{demo ? "Sample activity" : "Recent activity"}</span><span>{demo ? "Demo timeline" : "This brief"}</span></div>{demo ? <ol className={styles.timeline}>{demoActivity.map((item) => <li key={item.id}><Avatar name={item.person.name} /><div className={styles.event}><p><strong>{item.person.name}</strong> {item.action}</p><small>{item.context}</small><span><Icon name={item.icon} size={12} />{item.time}</span></div></li>)}</ol> : <div className={styles.empty}><Icon name="workflow" size={26} /><strong>No activity to show yet</strong><p>Explore the demo to preview a team activity timeline.</p><button type="button" onClick={() => setDemo(true)}>View demo activity<Icon name="arrow" size={14} /></button></div>}</section>}
    </div>
    <footer className={styles.footer}><span><Icon name={demo ? "brief" : "person"} size={14} />{demo ? "Demo people and actions" : "Members saved in this browser"}</span><button type="button" onClick={onClose}>Done</button></footer>
  </DashboardDialog>;
}
