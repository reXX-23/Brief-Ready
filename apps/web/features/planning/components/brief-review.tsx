"use client";

import { useState } from "react";
import { Button } from "../../../app/components/shared/button";
import Icon from "../../../app/components/shared/icons";
import { Pill } from "../../../app/components/shared/pill";
import type { Brief, BriefQuestion } from "../../../app/components/dashboard/workspace-types";
import { clientQuestions, checklistText } from "../lib/review-brief";
import styles from "./brief-review.module.css";

export function BriefReview({ brief, readOnly = false, onSave }: { brief: Brief; readOnly?: boolean; onSave: (next: Brief) => Promise<boolean> }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState("");
  const [newItem, setNewItem] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [completion, setCompletion] = useState<{ id: string; value: boolean } | null>(null);
  const rows = brief.questions ?? [];
  const checklist = rows.filter((row) => row.isDeliverable);
  const questions = clientQuestions(brief);
  const original = brief.originalRequest ?? brief.request;
  const confirmed = checklist.filter((row) => row.status === "confirmed");
  const completed = confirmed.filter((row) => row.completed).length;

  async function save(next: Brief) {
    setPending(true); setError("");
    try {
      if (!await onSave(next)) { setError("Could not save. Your saved checklist is unchanged. Try again."); return false; }
      return true;
    } catch { setError("Could not save. Try again."); return false; }
    finally { setPending(false); }
  }

  async function copy(kind: string, text: string) {
    try { await navigator.clipboard.writeText(text); setCopied(kind); setError(""); }
    catch { setError("Copy failed. Please select the text and copy it manually."); }
  }

  function move(row: BriefQuestion, offset: number) {
    const target = checklist[checklist.indexOf(row) + offset];
    if (!target) return;
    const next = [...rows], from = next.indexOf(row), to = next.indexOf(target);
    [next[from], next[to]] = [next[to]!, next[from]!];
    void save({ ...brief, questions: next });
  }

  return <section className={styles.review} aria-label="Project request review" aria-busy={pending}>
    <div className={styles.sourceCard}>
      <details className={styles.source} open>
        <summary><span className={styles.sourceIcon}><Icon name="brief" size={18} /></span><span><span className={styles.eyebrow}>THE STARTING POINT</span><span className={styles.sourceTitle}>Original request</span></span><Icon name="chevron" size={16} /></summary>
        {original.trim() ? <blockquote>{original}</blockquote> : <p className={styles.sourceEmpty}>No original request was saved for this brief. Add requirements below to start your review.</p>}
      </details>
      <div className={styles.counts} aria-label="Requirement review totals">
        {(["confirmed", "unclear", "missing"] as const).map((status) => <Pill key={status} tone={status === "confirmed" ? "green" : status === "unclear" ? "amber" : "neutral"} dot><strong>{rows.filter((row) => row.status === status).length}</strong> {status[0]!.toUpperCase() + status.slice(1)}</Pill>)}
      </div>
    </div>

    <section className={styles.card} aria-label="Deliverables checklist">
      <header className={styles.sectionHeader}>
        <div className={styles.heading}><span className={styles.sectionIcon}><Icon name="list" size={19} /></span><div><h2>Deliverables checklist <span className={styles.total}>{checklist.length}</span></h2><p>Agree on the scope, then track what’s done.</p></div></div>
        <Button variant="secondary" className={styles.compactButton} disabled={!checklist.length} onClick={() => void copy("checklist", checklistText(brief))}><Icon name={copied === "checklist" ? "check" : "copy"} size={14} />{copied === "checklist" ? "Checklist copied" : "Copy checklist"}</Button>
      </header>
      {!!confirmed.length && <div className={styles.progress}><span>{completed} of {confirmed.length} confirmed deliverables complete</span><div className={styles.progressTrack} aria-hidden="true"><span style={{ width: `${completed / confirmed.length * 100}%` }} /></div></div>}
      {!checklist.length && <div className={styles.empty}><Icon name="list" size={24} /><div><strong>Your scope starts here</strong><p>Confirmed deliverables will appear here. New items stay open for confirmation.</p></div></div>}
      <ul className={styles.checklist}>
        {checklist.map((row, index) => <li key={row.id}>
          <div className={styles.itemRow}>
            <label className={styles.itemLabel}>
              <input type="checkbox" aria-label={`Complete ${row.label}`} checked={(completion?.id === row.id ? completion.value : !!row.completed) && row.status === "confirmed"} disabled={readOnly || pending || row.status !== "confirmed"} onChange={async (event) => { const value = event.target.checked; setCompletion({ id: row.id, value }); await save({ ...brief, questions: rows.map((q) => q.id === row.id ? { ...q, completed: value } : q) }); setCompletion(null); }} />
              <span className={styles.itemName} data-completed={row.completed && row.status === "confirmed" || undefined}>{row.label}</span>
            </label>
            <Pill tone={row.status === "confirmed" ? "green" : "amber"} dot>{row.status === "confirmed" ? row.completed ? "Completed" : "Confirmed" : "To be confirmed"}</Pill>
            {!readOnly && <div className={styles.itemActions}>
              <Button variant="text" className={styles.editButton} aria-label={`Rename ${row.label}`} aria-expanded={editingId === row.id} disabled={pending} onClick={() => setEditingId(editingId === row.id ? null : row.id)}><Icon name="compose" size={14} />Edit</Button>
              <Button variant="secondary" className={styles.iconButton} aria-label={`Move ${row.label} up`} title="Move up" disabled={pending || index === 0} onClick={() => move(row, -1)}><Icon name="arrow" size={14} /></Button>
              <Button variant="secondary" className={styles.iconButton} aria-label={`Move ${row.label} down`} title="Move down" disabled={pending || index === checklist.length - 1} onClick={() => move(row, 1)}><span className={styles.down}><Icon name="arrow" size={14} /></span></Button>
              <Button variant="secondary" className={`${styles.iconButton} ${styles.removeButton}`} aria-label={`Remove ${row.label} from checklist`} title="Remove from checklist" disabled={pending} onClick={() => void save({ ...brief, questions: rows.map((q) => q.id === row.id ? { ...q, isDeliverable: false, completed: false } : q) })}><Icon name="trash" size={14} /></Button>
            </div>}
          </div>
          {!readOnly && editingId === row.id && <ChecklistEditor key={`${row.id}-${row.label}`} row={row} disabled={pending} onCancel={() => setEditingId(null)} onSave={async (label) => {
            const saved = await save({ ...brief, questions: rows.map((q) => q.id === row.id ? { ...q, label, status: "unclear", statusLabel: undefined, confirmedByUser: false, completed: false, clientQuestion: `Please confirm this deliverable: ${label}?` } : q) });
            if (saved) setEditingId(null);
            return saved;
          }} />}
        </li>)}
      </ul>
      {!readOnly && <form className={styles.add} onSubmit={async (event) => {
        event.preventDefault(); const label = newItem.trim(); if (!label) return;
        const row: BriefQuestion = { id: `checklist-${crypto.randomUUID()}`, label, section: "Deliverables", hint: "", status: "unclear", isDeliverable: true, completed: false, clientQuestion: `Please confirm this deliverable: ${label}?`, questionPriority: 1 };
        if (await save({ ...brief, questions: [...rows, row], answers: { ...brief.answers, [row.id]: "To be confirmed" } })) setNewItem("");
      }}><label htmlFor={`new-deliverable-${brief.id}`}>Add a deliverable</label><div className={styles.addControls}><input id={`new-deliverable-${brief.id}`} value={newItem} onChange={(event) => setNewItem(event.target.value)} maxLength={200} placeholder="e.g. Contact page or booking form" required disabled={pending} /><Button type="submit" className={styles.compactButton} disabled={pending || !newItem.trim() || rows.length >= 200}><Icon name="plus" size={15} />Add to checklist</Button></div><p>New deliverables need confirmation before you can mark them complete.</p></form>}
    </section>

    <section className={styles.card} aria-label="Questions for the client">
      <header className={styles.sectionHeader}><div className={styles.heading}><span className={styles.sectionIcon}><Icon name="people" size={19} /></span><div><h2>Questions for the client <span className={styles.total}>{questions.length}</span></h2><p>A short list to send before work begins.</p></div></div><Button variant="secondary" className={styles.compactButton} disabled={!questions.length} onClick={() => void copy("questions", questions.map((q, index) => `${index + 1}. ${q.text}`).join("\n"))}><Icon name={copied === "questions" ? "check" : "copy"} size={14} />{copied === "questions" ? "Questions copied" : "Copy questions"}</Button></header>
      <ol className={styles.questions}>{questions.map((q, index) => <li key={q.id}><span className={styles.questionNumber} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span><div><Pill tone={q.priority === 1 ? "amber" : "neutral"}>{q.priority === 1 ? "Blocking" : q.priority === 2 ? "Important" : "Refinement"}</Pill><p>{q.text}</p></div></li>)}</ol>
      {!questions.length && <div className={styles.empty}><Icon name="check" size={24} /><div><strong>No open questions</strong><p>Questions will appear here when a requirement needs the client’s answer.</p></div></div>}
    </section>
    {copied && <p className={styles.feedback} role="status"><Icon name="check" size={14} />{copied === "questions" ? "Client questions copied." : "Checklist copied."}</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
  </section>;
}

function ChecklistEditor({ row, disabled, onSave, onCancel }: { row: BriefQuestion; disabled: boolean; onSave: (label: string) => Promise<boolean>; onCancel: () => void }) {
  const [label, setLabel] = useState(row.label);
  return <form className={styles.rename} onSubmit={async (event) => { event.preventDefault(); if (label.trim() && label.trim() !== row.label) await onSave(label.trim()); }}>
    <label htmlFor={`checklist-edit-${row.id}`}>Edit {row.label}</label>
    <div className={styles.renameControls}><input id={`checklist-edit-${row.id}`} value={label} onChange={(event) => setLabel(event.target.value)} maxLength={200} required disabled={disabled} /><Button type="submit" className={styles.compactButton} disabled={disabled || !label.trim() || label.trim() === row.label}>Save name</Button><Button variant="secondary" className={styles.compactButton} disabled={disabled} onClick={onCancel}>Cancel</Button></div>
    <p>Changing the scope sends this item back for confirmation.</p>
  </form>;
}
