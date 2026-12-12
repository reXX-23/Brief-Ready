"use client";

import { AsyncForm } from "../shared/async-form";
import { useWorkspaceUi } from "../../../features/workspaces/ui-store";

import { useState } from "react";
import type { FormEvent, ReactNode } from "react";
import { useIsMutating } from "@tanstack/react-query";
import DashboardDialog from "./dashboard-dialog";
import { BriefAttachments } from "./brief-attachments";
import { detailColors, detailStatuses, detailTone, detailStatus } from "./brief-detail-options";
import { Pill } from "../shared/pill";
import Icon from "./icons";
import type { BriefQuestion } from "./workspace-store";
import type { BriefStatusOption } from "./workspace-types";
import styles from "./brief-detail.module.css";

export function BriefWritingDialog({ question, answer, isNew, layout = "dialog", briefTitle = "Brief", sectionNames = [], statusOptions = detailStatuses.map((option) => ({ label: option.label, status: option.value })), onSave, onRemove, onClose }: { question: BriefQuestion; answer: string; isNew: boolean; layout?: "dialog" | "page"; briefTitle?: string; sectionNames?: string[]; statusOptions?: BriefStatusOption[]; onSave: (question: BriefQuestion, answer: string) => Promise<boolean>; onRemove: () => Promise<boolean>; onClose: () => void }) {
  const storageError = useWorkspaceUi((state) => state.error);
  const currentStatus = detailStatus(question, answer);
  const initialStatus = statusOptions.find((option) => option.label === currentStatus.label) ?? statusOptions.find((option) => option.status === currentStatus.value) ?? statusOptions[0]!;
  const [label, setLabel] = useState(question.label);
  const [hint, setHint] = useState(question.hint);
  const [content, setContent] = useState(answer);
  const [section, setSection] = useState(question.section);
  const [tone, setTone] = useState(() => detailTone(question));
  const [status, setStatus] = useState(() => initialStatus.status);
  const [pillName, setPillName] = useState(question.pillLabel || question.section);
  const [statusName, setStatusName] = useState(() => initialStatus.label);
  const [attachments, setAttachments] = useState(question.attachments ?? []);
  const [mediaBusy, setMediaBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState<"discard" | "delete" | null>(null);
  const [confirmationError, setConfirmationError] = useState("");
  const selectedStatus = detailStatuses.find((option) => option.value === status) ?? detailStatuses[0];
  const dirty = label !== question.label || hint !== question.hint || content !== answer || section !== question.section || tone !== detailTone(question) || status !== initialStatus.status || pillName !== (question.pillLabel || question.section) || statusName !== initialStatus.label || attachments.length !== (question.attachments?.length ?? 0) || attachments.some((file, index) => file.id !== question.attachments?.[index]?.id);

  function close() {
    if (mediaBusy || dirty) setConfirmation("discard");
    else onClose();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mediaBusy || confirmation) return;
    if (!section.trim()) { setError("Give this group a name."); return; }
    if (!label.trim()) { setError("Give this detail a name."); return; }
    if (!await onSave({ ...question, label: label.trim(), hint: hint.trim(), section: section.trim(), tone, status, pillLabel: pillName.trim() || section.trim(), statusLabel: statusName.trim() || selectedStatus.label, attachments }, content)) { setError("Your notes could not be saved. Please try again."); return; }
    onClose();
  }

  const actions = (pending: boolean) => <footer className={styles.editorFooter}>
    {(storageError || error) && <p className={styles.editorError} role="alert">{storageError || error}</p>}
    <div className={styles.editorActions}>
      {layout === "page" && <span className={styles.documentSaveState} role="status" aria-live="polite">{pending ? "Saving…" : dirty ? "Unsaved changes" : "All changes saved"}</span>}
      {!isNew && <button type="button" className={styles.editorDelete} aria-label="Delete detail" disabled={mediaBusy} onClick={() => setConfirmation("delete")}><Icon name="trash" size={16} /><span>Delete detail</span></button>}
      <div className={styles.editorSaveActions}><button type="button" className={styles.secondary} disabled={pending} onClick={close}>Cancel</button><button type="submit" className={styles.primary} disabled={mediaBusy || pending} aria-busy={pending}><Icon name="check" size={16} />{pending ? isNew ? "Creating…" : "Saving…" : mediaBusy ? "Finishing attachment..." : isNew ? "Add detail" : "Save changes"}</button></div>
    </div>
  </footer>;

  return <DetailEditorFrame layout={layout} title={isNew ? "Add detail" : label} briefTitle={briefTitle} section={section} onClose={close}>
    <AsyncForm onSubmit={submit} showPendingStatus={false} className={styles.editorForm} onChange={() => { if (error) setError(""); }} onKeyDown={(event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === "Enter") { event.preventDefault(); event.currentTarget.requestSubmit(); }
    }}>
      {(pending) => <>
      {layout === "page" && actions(pending)}
      <div className={styles.editorBody}>
        {layout === "dialog" && <p className={styles.editorIntro}>Keep the important context, decisions, and references in one place.</p>}
        {layout === "page" && <div className={styles.documentPills}><Pill tone={tone}>{pillName || section || "Group"}</Pill><Pill tone={selectedStatus.tone} dot>{statusName || selectedStatus.label}</Pill>{question.priority && <Pill>{question.priority}</Pill>}{question.milestone && <Pill>{question.milestone}</Pill>}{question.pills?.map((pill, index) => <Pill key={index} tone={pill.tone}>{pill.label}</Pill>)}</div>}
        <div className={styles.editorField}><label htmlFor="detail-name">Detail title <span>Required</span></label>{layout === "page" ? <h1 className={styles.documentTitle} aria-label={label || "Untitled detail"}><input id="detail-name" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="Untitled detail" maxLength={200} required /></h1> : <input id="detail-name" value={label} onChange={(event) => setLabel(event.target.value)} placeholder="e.g. Project goals" maxLength={200} required />}</div>
        <div className={styles.editorMetadata}>
          <div className={styles.editorField}><label htmlFor="detail-section">Group</label><input id="detail-section" list="detail-groups" value={section} onChange={(event) => { if (pillName === section) setPillName(event.target.value); setSection(event.target.value); }} maxLength={80} required aria-describedby="group-help" /><datalist id="detail-groups">{[...new Set([...sectionNames, question.section])].map((category) => <option key={category} value={category} />)}</datalist><small id="group-help">Choose a group or type a new name.</small></div>
          <div className={styles.editorField}><label htmlFor="detail-status">Status</label><select id="detail-status" value={statusName} onChange={(event) => {
            const next = statusOptions.find((option) => option.label === event.target.value);
            if (!next) return;
            setStatusName(next.label);
            setStatus(next.status);
          }}>{!statusOptions.some((option) => option.label === statusName) && <option value={statusName}>{statusName}</option>}{statusOptions.map((option) => <option key={option.label} value={option.label}>{option.label}</option>)}</select></div>
        </div>
        <div className={`${styles.editorField} ${layout === "page" ? styles.documentNotes : styles.modalNotes}`}><div className={styles.editorLabelRow}><label htmlFor="detail-notes">Notes</label><span id="notes-count">{content.length.toLocaleString()} / 4,000</span></div>{hint.trim() && <small>{hint}</small>}<textarea id="detail-notes" value={content} onChange={(event) => setContent(event.target.value)} placeholder="What should someone know about this detail?" rows={7} maxLength={4000} aria-describedby="notes-count" /></div>
        {(question.priority || question.milestone || question.links?.length) ? <div><p>{[question.priority, question.milestone].filter(Boolean).join(" ? ")}</p>{question.links?.map((link) => <p key={link}><a href={link} target="_blank" rel="noreferrer">{link}</a></p>)}</div> : null}
        <BriefAttachments files={attachments} onChange={setAttachments} onError={setError} onBusyChange={setMediaBusy} />
        <details className={styles.editorCustomize}><summary><Icon name="settings" size={16} /><span>Labels & description</span><Icon name="chevron" size={16} /></summary><div className={styles.editorCustomizeBody}>
          <div className={styles.editorField}><label htmlFor="detail-description">Description <span>Optional</span></label><input id="detail-description" value={hint} onChange={(event) => setHint(event.target.value)} placeholder="A short prompt or extra context" maxLength={400} /></div>
          <div className={styles.editorMetadata}><div className={styles.editorField}><label htmlFor="category-label">Group label</label><input id="category-label" value={pillName} onChange={(event) => setPillName(event.target.value)} maxLength={40} /></div><div className={styles.editorField}><label htmlFor="status-label">Status label</label><input id="status-label" value={statusName} onChange={(event) => setStatusName(event.target.value)} maxLength={40} /></div></div>
          <fieldset className={styles.editorColors}><legend>Group label color</legend><div className={styles.pillOptions}>{detailColors.map((option) => <button key={option.value} type="button" aria-label={`${option.label} pill color`} aria-pressed={tone === option.value} onClick={() => setTone(option.value)}><Pill tone={option.value} dot>{option.label}</Pill></button>)}</div></fieldset>
          <div className={styles.editorPreview}><span>Preview</span><Pill tone={tone}>{pillName || section || "Group"}</Pill><Pill tone={selectedStatus.tone} dot>{statusName || selectedStatus.label}</Pill></div>
        </div></details>
      </div>
      {layout === "dialog" && actions(pending)}
      </>}
    </AsyncForm>
    {confirmation && <DashboardDialog title={confirmation === "delete" ? "Delete this detail?" : "Discard your changes?"} onClose={() => { setConfirmation(null); setConfirmationError(""); }} showStorageError={false} className={styles.detailConfirmationDialog}>
      <AsyncForm onSubmit={async (event) => {
        event.preventDefault();
        if (confirmation === "discard") { onClose(); return; }
        if (await onRemove()) onClose();
        else setConfirmationError("This detail could not be deleted. Please try again.");
      }}>
        {(pending) => <>
        <p className={styles.confirmationDescription}>{confirmation === "delete" ? "Its notes and attachments will also be removed." : "Your edits have not been saved."}</p>
        {confirmationError && <p className={styles.editorError} role="alert">{confirmationError}</p>}
        <div className={styles.confirmationButtons}><button type="button" className={styles.secondary} disabled={pending} onClick={() => { setConfirmation(null); setConfirmationError(""); }}>Keep editing</button><button type="submit" className={styles.deleteDetail} disabled={pending} aria-busy={pending}>{pending ? confirmation === "delete" ? "Deleting…" : "Discarding…" : confirmation === "delete" ? "Delete detail" : "Discard changes"}</button></div>
        </>}
      </AsyncForm>
    </DashboardDialog>}
  </DetailEditorFrame>;
}

function DetailEditorFrame({ layout, title, briefTitle, section, onClose, children }: { layout: "dialog" | "page"; title: string; briefTitle: string; section: string; onClose: () => void; children: ReactNode }) {
  const saving = useIsMutating({ mutationKey: ["workspace-write"] }) > 0;
  if (layout === "dialog") return <DashboardDialog title={title} onClose={onClose} showStorageError={false} className={`${styles.writingDialog} ${styles.editorDialog} ${styles.detailEditorDialog}`}>{children}</DashboardDialog>;
  return <section className={styles.detailDocument} aria-label="Detail editor" aria-busy={saving} inert={saving || undefined}><nav className={styles.documentBreadcrumb} aria-label="Detail breadcrumb"><button type="button" onClick={onClose} title="Back to brief"><Icon name="arrow" size={15} /><span>{briefTitle}</span></button><span aria-hidden="true">/</span><span>{section}</span><span aria-hidden="true">/</span><span aria-current="page">{title || "Untitled detail"}</span></nav>{children}</section>;
}

export function ProjectWritingDialog({ title, request, onSave, onClose }: { title: string; request: string; onSave: (title: string, request: string) => Promise<boolean>; onClose: () => void }) {
  const storageError = useWorkspaceUi((state) => state.error);
  const [name, setName] = useState(title);
  const [context, setContext] = useState(request);
  const [error, setError] = useState("");
  const [discarding, setDiscarding] = useState(false);
  function close() {
    if (name !== title || context !== request) setDiscarding(true);
    else onClose();
  }
  return <DashboardDialog title="Project overview" onClose={close} showStorageError={false} className={`${styles.writingDialog} ${styles.editorDialog} ${styles.projectDialog}`}>
    <AsyncForm className={styles.editorForm} onSubmit={async (event) => {
      event.preventDefault();
      if (discarding) return;
      if (!name.trim()) { setError("Give your brief a title."); return; }
      if (await onSave(name.trim(), context.trim())) onClose(); else setError("Your project could not be saved. Please try again.");
    }}>
      {(pending) => <>
      <div className={styles.editorBody}>
        <p className={styles.editorIntro}>Give your project a clear name and the context your team needs.</p>
        <div className={styles.editorField}><label htmlFor="project-name">Project name <span>Required</span></label><input id="project-name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Website redesign" required maxLength={120} /></div>
        <div className={styles.editorField}><div className={styles.editorLabelRow}><label htmlFor="project-context">Background</label><span id="context-count">{context.length.toLocaleString()} / 10,000</span></div><textarea id="project-context" value={context} onChange={(event) => setContext(event.target.value)} placeholder="Why this project, and what should the team know?" rows={7} maxLength={10000} aria-describedby="context-count" /></div>
      </div>
      <footer className={styles.editorFooter}>
        {(storageError || error) && <p className={styles.editorError} role="alert">{storageError || error}</p>}
        {discarding ? <div className={styles.editorConfirm} role="alert"><div><strong>Discard your changes?</strong><p>Your edits have not been saved.</p></div><div className={styles.editorConfirmActions}><button type="button" className={styles.secondary} onClick={() => setDiscarding(false)}>Keep editing</button><button type="button" className={styles.deleteDetail} onClick={onClose}>Discard changes</button></div></div> : <div className={styles.editorActions}><div className={styles.editorSaveActions}><button type="button" className={styles.secondary} disabled={pending} onClick={close}>Cancel</button><button type="submit" className={styles.primary} disabled={pending} aria-busy={pending}><Icon name="check" size={16} />{pending ? "Saving…" : "Save project"}</button></div></div>}
      </footer>
      </>}
    </AsyncForm>
  </DashboardDialog>;
}
