"use client";

import { useState } from "react";
import DashboardDialog from "./dashboard-dialog";
import { AsyncForm } from "../shared/async-form";
import { Button } from "../shared/button";
import Icon from "./icons";
import type { Brief } from "./workspace-types";
import styles from "./brief-members.module.css";

export default function BriefMembers({ brief, onSave, label, className, compact = false }: {
  brief: Brief; onSave: (members: string[]) => Promise<boolean>;
  label?: string; className?: string; compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const members = brief.members ?? [];
  return <><button type="button" className={[styles.trigger, compact ? styles.compact : styles.headerTrigger, className].filter(Boolean).join(" ")}
    aria-label={`Edit members for ${brief.title}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
    <Icon name="person" size={17} />{!compact && <span>{label || "Members"}</span>}<span className={styles.count}>{members.length}</span>
  </button>{open && <MemberEditor brief={brief} onSave={onSave} onClose={() => setOpen(false)} />}</>;
}

function MemberEditor({ brief, onSave, onClose }: { brief: Brief; onSave: (members: string[]) => Promise<boolean>; onClose: () => void }) {
  const [names, setNames] = useState(() => (brief.members ?? []).join("\n"));
  const [error, setError] = useState("");
  return <DashboardDialog title="Brief contributors" onClose={onClose} className={styles.dialog}>
    <div className={styles.body}><p>{brief.title}</p>
      <p>Save contributor names with this brief. Names do not send invitations or grant workspace access.</p>
      <AsyncForm className={styles.editorForm} onSubmit={async () => {
        const members = [...new Set(names.split(/[\n,]+/).map((name) => name.trim()).filter(Boolean))];
        if (members.length > 20 || members.some((name) => name.length > 80)) { setError("Use up to 20 names, with at most 80 characters each."); return; }
        if (!await onSave(members)) { setError("Contributors could not be saved. Please try again."); return; }
        onClose();
      }}>{(pending) => <><label htmlFor="brief-members">Contributor names</label>
        <textarea id="brief-members" value={names} onChange={(event) => setNames(event.target.value)} rows={5} maxLength={2000} placeholder="One name per line" />
        {error && <p className={styles.error} role="alert">{error}</p>}
        <Button type="submit" className={styles.saveButton} disabled={pending} aria-busy={pending}>{pending ? "Saving…" : "Save contributors"}</Button>
        </>}
      </AsyncForm>
    </div>
  </DashboardDialog>;
}
