"use client";

import { useState } from "react";
import DashboardDialog from "./dashboard-dialog";
import NewBriefButton from "./new-brief-button";
import Icon from "./icons";
import type { Brief } from "./workspace-store";
import styles from "./brief-table.module.css";

export default function BriefMembers({ brief, onSave, label, className }: { brief: Brief; onSave: (members: string[]) => boolean; label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return <><button type="button" className={[styles.members, className].filter(Boolean).join(" ")} aria-label={`Edit members for ${brief.title}`} title={brief.members?.join(", ") || "Add members"} onClick={() => setOpen(true)}>{brief.members?.length ? <><span className={styles.avatarStack}>{brief.members.slice(0, 3).map((member) => <span key={member} className={styles.avatar} aria-hidden="true">{member.charAt(0).toUpperCase()}</span>)}</span><span>{label || brief.members.length}{brief.members.length > 3 ? ` +${brief.members.length - 3}` : ""}</span></> : <><Icon name="person" size={16} /><span>{label || "Members"}</span></>}</button>{open && <MembersDialog brief={brief} onSave={onSave} onClose={() => setOpen(false)} />}</>;
}

function MembersDialog({ brief, onSave, onClose }: { brief: Brief; onSave: (members: string[]) => boolean; onClose: () => void }) {
  const [names, setNames] = useState((brief.members ?? []).join("\n"));
  const [error, setError] = useState("");
  return <DashboardDialog title="Brief members" onClose={onClose}><form className={styles.memberForm} onSubmit={(event) => {
    event.preventDefault();
    const members = [...new Set(names.split(/[\n,]+/).map((name) => name.trim()).filter(Boolean))];
    if (members.length > 20 || members.some((name) => name.length > 80)) { setError("Use up to 20 names, with no more than 80 characters each."); return; }
    if (!onSave(members)) { setError("Members could not be saved. Please try again."); return; }
    onClose();
  }}><p>Keep track of the people involved in {brief.title}.</p><label htmlFor="brief-members">Member names</label><textarea id="brief-members" value={names} onChange={(event) => setNames(event.target.value)} placeholder="One name per line" rows={5} maxLength={2000} aria-describedby="member-help" /><small id="member-help">Add up to 20 names, separated by new lines or commas.</small>{error && <p role="alert">{error}</p>}<div className={styles.memberActions}><button type="button" onClick={onClose}>Cancel</button><NewBriefButton type="submit" label="Save members" /></div></form></DashboardDialog>;
}
