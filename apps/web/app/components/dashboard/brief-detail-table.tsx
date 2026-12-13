"use client";

import { AsyncForm } from "../shared/async-form";
import { useWorkspaceUi } from "../../../features/workspaces/ui-store";

import { useRef, useState } from "react";
import Image from "next/image";
import DashboardDialog from "./dashboard-dialog";
import { ActionDropdown } from "../shared/action-dropdown";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control";
import { Pill } from "../shared/pill";
import { PillDropdown } from "../shared/pill-dropdown";
import { DetailTable, DetailTableRow } from "./detail-table";
import Icon from "./icons";
import { searchBriefDetails } from "./brief-detail-search";
import { detailStatuses, detailTone, detailStatus, isRequirementStatus } from "./brief-detail-options";

const detailDateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
import type { BriefQuestion } from "./workspace-store";
import type { BriefColumnLabels, BriefStatusOption } from "./workspace-types";
import styles from "./brief-detail.module.css";

export default function BriefDetailTable({ searchQuery = "", columnLabels, onRenameColumn, questions, answers, sectionNames = [], updatedAt, onOpen, onAdd, onUpdate, onRenameGroup, onRemoveGroup, statusOptions, onCreateStatus, onRemoveStatus }: { searchQuery?: string; columnLabels?: BriefColumnLabels; onRenameColumn: (column: keyof BriefColumnLabels, label: string) => Promise<boolean>; questions: BriefQuestion[]; sectionNames?: string[]; answers: Record<string, string>; updatedAt?: string; onOpen: (question: BriefQuestion) => void; onAdd: (section: string) => void; onUpdate: (question: BriefQuestion, answer?: string) => Promise<boolean>; onRenameGroup: (section: string, name: string) => Promise<boolean>; onRemoveGroup: (section: string) => Promise<boolean>; statusOptions: BriefStatusOption[]; onCreateStatus: (questionId: string, option: BriefStatusOption) => Promise<boolean>; onRemoveStatus: (label: string) => Promise<boolean> }) {
  const [view, setView] = useState<"table" | "cards">("table");
  const [savingCount, setSavingCount] = useState(0);
  const [saveState, setSaveState] = useState<"idle" | "saved" | "error">("idle");
  const [dirtyFields, setDirtyFields] = useState<string[]>([]);
  const [newCategoryFor, setNewCategoryFor] = useState<BriefQuestion | null>(null);
  const [newStatusFor, setNewStatusFor] = useState<BriefQuestion | null>(null);
  const [deleteStatus, setDeleteStatus] = useState<string | null>(null);
  const failedUpdates = useRef(new Set<string>());
  const [groupAction, setGroupAction] = useState<{ section: string; action: "rename" | "delete" } | null>(null);
  const date = updatedAt ? new Date(updatedAt) : null;
  const dateLabel = date && !Number.isNaN(date.getTime()) ? detailDateFormatter.format(date) : null;
  const sections = [...new Set([...sectionNames, ...questions.map((question) => question.section)])];
  const matchingQuestions = searchBriefDetails(questions, answers, searchQuery);
  const visibleSections = searchQuery.trim() ? sections.filter((section) => matchingQuestions.some((question) => question.section === section)) : sections;
  function markDirty(key: string, dirty: boolean) {
    setDirtyFields((fields) => dirty ? fields.includes(key) ? fields : [...fields, key] : fields.filter((field) => field !== key));
  }
  async function update(question: BriefQuestion, answer?: string) {
    const key = `${question.id}-${answer === undefined ? "properties" : "notes"}`;
    setSavingCount((count) => count + 1);
    try {
      const saved = await onUpdate(question, answer);
      if (saved) { failedUpdates.current.delete(key); markDirty(key, false); }
      else failedUpdates.current.add(key);
      setSaveState(failedUpdates.current.size ? "error" : "saved");
      return saved;
    } catch {
      failedUpdates.current.add(key);
      setSaveState("error");
      return false;
    } finally { setSavingCount((count) => count - 1); }
  }
  function addGroup(nextView: "table" | "cards") {
    setView(nextView);
    let number = 1;
    while (sections.includes(`New group ${number}`)) number++;
    onAdd(nextView === "cards" && sections.length ? sections[0]! : `New group ${number}`);
  }
  return <><div className={styles.detailViewToolbar}><h2>Brief details</h2><div className={styles.detailToolbarActions}><span className={styles.tableSaveStatus} role="status" aria-live="polite" data-state={savingCount ? "saving" : saveState === "error" ? "error" : dirtyFields.length ? "dirty" : saveState}><span aria-hidden="true" />{savingCount ? "Saving…" : saveState === "error" ? "Changes not saved" : dirtyFields.length ? "Unsaved changes" : saveState === "saved" ? "All changes saved" : "Autosave on"}</span><ActionDropdown label="Add" menuLabel="Add to brief" options={[{ label: "Add table", icon: "table", onSelect: () => addGroup("table") }, { label: "Add card", icon: "grid", onSelect: () => addGroup("cards") }]} /><SegmentedControl label="Detail view"><SegmentedControlItem active={view === "table"} onClick={() => setView("table")} label="Table" icon="table" /><SegmentedControlItem active={view === "cards"} onClick={() => setView("cards")} label="Cards" icon="grid" /></SegmentedControl></div></div>{view === "table" && <p className={styles.detailEditHint}>Confirmed: explicitly agreed. Unclear: needs clarification or review. Missing: not stated. Select a status to update it. Edits save automatically.</p>}<div className={styles.detailGroups}>{visibleSections.map((section) => <section key={section} aria-label={`${section} details`}>
    <div className={styles.groupHeading}><Icon name={section === "Planning" ? "workflow" : "brief"} size={19} /><h2>{section}</h2><Pill>{questions.filter((question) => question.section === section).length} {questions.filter((question) => question.section === section).length === 1 ? "detail" : "details"}</Pill><ActionDropdown label="Modify" menuLabel={`Actions for ${section}`} options={[{ label: "Add detail", icon: "plus", onSelect: () => onAdd(section) }, { label: "Rename", icon: "compose", onSelect: () => setGroupAction({ section, action: "rename" }) }, { label: "Delete", icon: "trash", onSelect: () => setGroupAction({ section, action: "delete" }) }]} /></div>
    <div className={styles.tableViewLabel}><Icon name={view === "table" ? "table" : "grid"} size={13} />{view === "table" ? "Table" : "Cards"}</div>
    {view === "cards" ? <><div className={styles.detailCardGrid}>{matchingQuestions.filter((question) => question.section === section).map((question) => <button key={question.id} type="button" className={styles.detailCard} onClick={() => onOpen(question)} aria-label={`Edit ${question.label} in card`}><h3>{question.label}</h3><span className={styles.detailCardMeta}><Pill tone={detailStatus(question, answers[question.id] ?? "").tone} dot>{detailStatus(question, answers[question.id] ?? "").label}</Pill><Pill tone={detailTone(question)}>{question.pillLabel || question.section}</Pill>{dateLabel && <time dateTime={updatedAt}>{dateLabel}</time>}</span><p>{answers[question.id]?.trim() || (question.attachments?.length ? `${question.attachments.length} attachments` : "Add notes for this detail")}</p><DetailCardImage question={question} /><span className={styles.scopeCardAction}>Open detail<Icon name="arrow" size={15} /></span></button>)}</div><button className={`${styles.addQuestion} ${styles.cardAddDetail}`} type="button" onClick={() => onAdd(section)}><Icon name="plus" size={14} />Add detail</button></> : <DetailTable columnLabels={columnLabels} onRenameColumn={onRenameColumn} caption={`${section} details. Open a detail to edit its notes.`}>
      <tbody>{matchingQuestions.filter((question) => question.section === section).map((question) => <DetailTableRow key={question.id} label={question.label}>
        <th scope="row"><InlineDetailCell key={`${question.id}-${question.label}`} question={question} value={question.label} onDirty={(dirty) => markDirty(`${question.id}-properties`, dirty)} onSave={(label) => update({ ...question, label })} onOpen={(label) => onOpen({ ...question, label })} /></th>
        <td><InlineDetailCell key={`${question.id}-${answers[question.id] ?? ""}`} question={question} notes value={answers[question.id] ?? ""} onDirty={(dirty) => markDirty(`${question.id}-notes`, dirty)} onSave={(answer) => update(question, answer)} onOpen={() => onOpen(question)} /></td>
        <td className={styles.pillCell}><PillDropdown id={`category-${question.id}`} label={`Change category for ${question.label}`} menuLabel="Category" value={question.section} onDeleteOption={(section) => setGroupAction({ section, action: "delete" })} onAddNew={() => setNewCategoryFor(question)} options={sections.map((category) => ({ value: category, label: category, tone: detailTone({ ...question, section: category, tone: undefined }) }))} onValueChange={(category) => update({ ...question, section: category, pillLabel: category })}><Pill tone={detailTone(question)}>{question.pillLabel || section}</Pill></PillDropdown></td>
        <td className={styles.pillCell}><PillDropdown id={`status-${question.id}`} label={`Change status for ${question.label}`} menuLabel="Status" value={detailStatus(question, answers[question.id] ?? "").label} onAddNew={() => setNewStatusFor(question)} onDeleteOption={setDeleteStatus} canDeleteOption={(label) => statusOptions.length > 1 && !isRequirementStatus(label.toLowerCase())} options={statusOptions.map((option) => ({ value: option.label, label: option.label, tone: detailStatus({ ...question, status: option.status }, "").tone, dot: true }))} onValueChange={async (value) => { const status = statusOptions.find((option) => option.label === value); return status ? update({ ...question, status: status.status, statusLabel: status.label }) : false; }}><Pill tone={detailStatus(question, answers[question.id] ?? "").tone} dot>{detailStatus(question, answers[question.id] ?? "").label}</Pill></PillDropdown></td>
      </DetailTableRow>)}</tbody>
      <tfoot><tr><td colSpan={4}><button className={styles.addQuestion} type="button" onClick={() => onAdd(section)}><Icon name="plus" size={14} />Add detail</button></td></tr></tfoot>
    </DetailTable>}
  </section>)}</div>{!sections.length && !searchQuery.trim() && <p className={styles.emptyDetails}>Add a table or card to start your brief.</p>}{newStatusFor && <NewStatusDialog options={statusOptions} onSave={(option) => onCreateStatus(newStatusFor.id, option)} onClose={() => setNewStatusFor(null)} />}{deleteStatus && <DeleteStatusDialog label={deleteStatus} fallback={statusOptions.find((option) => option.label !== deleteStatus)?.label ?? ""} onSave={() => onRemoveStatus(deleteStatus)} onClose={() => setDeleteStatus(null)} />}{newCategoryFor && <NewHeadingDialog sections={sections} onSave={(name) => update({ ...(questions.find((question) => question.id === newCategoryFor.id) ?? newCategoryFor), section: name, pillLabel: name, tone: undefined })} onClose={() => setNewCategoryFor(null)} />}{groupAction && <GroupDialog key={`${groupAction.action}-${groupAction.section}`} section={groupAction.section} sections={sections} action={groupAction.action} count={questions.filter((question) => question.section === groupAction.section).length} onSave={(name) => groupAction.action === "delete" ? onRemoveGroup(groupAction.section) : onRenameGroup(groupAction.section, name)} onClose={() => setGroupAction(null)} />}</>;

}

function DetailCardImage({ question }: { question: BriefQuestion }) {
  const image = question.attachments?.find((file) => file.kind === "image");
  return image?.dataUrl ? <Image className={styles.detailCardImage} src={image.dataUrl} alt={image.name} width={480} height={240} unoptimized /> : null;
}

function InlineDetailCell({ question, value, notes = false, onSave, onOpen, onDirty }: { question: BriefQuestion; value: string; notes?: boolean; onSave: (value: string) => Promise<boolean>; onOpen: (value: string) => void; onDirty: (dirty: boolean) => void }) {
  const [draft, setDraft] = useState(value);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const pending = useRef<Promise<boolean> | null>(null);

  function save() {
    if (pending.current) return pending.current;
    const next = notes ? draft : draft.trim();
    if (!notes && !next) { setError("Enter a detail title."); return Promise.resolve(false); }
    if (next === value) return Promise.resolve(true);
    setSaving(true);
    pending.current = (async () => {
      try {
        const saved = await onSave(next);
        if (!saved) setError("Could not save. Leave the field again to retry.");
        return saved;
      } catch {
        setError("Could not save. Leave the field again to retry.");
        return false;
      } finally { pending.current = null; setSaving(false); }
    })();
    return pending.current;
  }

  const fieldProps = {
    className: styles.inlineDetailInput,
    "aria-label": notes ? `Edit notes for ${question.label}` : `Detail title for ${question.label}`,
    "aria-invalid": !!error,
    "aria-busy": saving,
    readOnly: saving,
    value: draft,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => { setDraft(event.target.value); setError(""); onDirty(event.target.value !== value); },
    onKeyDown: (event: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      if (event.key === "Enter" && (!notes || event.ctrlKey || event.metaKey)) { event.preventDefault(); event.currentTarget.blur(); }
      if (event.key === "Escape") { event.preventDefault(); setDraft(value); setError(""); onDirty(false); }
    },
  };

  return <div className={styles.inlineDetailCell} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) void save();
  }}>
    <div className={styles.inlineDetailEditor}>
      {!notes && <Icon name="brief" size={17} />}
      <textarea {...fieldProps} rows={1} maxLength={notes ? 4000 : 200} placeholder={notes ? "Add notes" : undefined} required={!notes} />
      <button type="button" className={styles.expandDetail} aria-label={notes ? `Expand notes for ${question.label}` : `Edit ${question.label}`} title="Open full editor" onClick={async () => { if (await save()) onOpen(notes ? draft : draft.trim()); }}>
        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" height="20" width="20" fill="currentColor" aria-hidden="true"><path d="M3,21V15H5v2.6l3.1-3.1l1.4,1.4L6.4,19H9v2H3Zm12,0V19h2.6l-3.1-3.1l1.4-1.4L19,17.6V15h2v6H15ZM8.1,9.5L5,6.4V9H3V3H9V5H6.4L9.5,8.1L8.1,9.5Zm7.8,0L14.5,8.1L17.6,5H15V3h6V9H19V6.4L15.9,9.5Z" /></svg>
      </button>
    </div>
    {!notes && (question.priority || question.milestone) && <small>{[question.priority, question.milestone].filter(Boolean).join(" · ")}</small>}
    {notes && !!question.attachments?.length && <small className={styles.inlineFiles}><Icon name="attachment" size={12} />{question.attachments.length} files</small>}
    {error && <small className={styles.inlineDetailError} role="alert">{error}</small>}
  </div>;
}

function NewStatusDialog({ options, onSave, onClose }: { options: BriefStatusOption[]; onSave: (option: BriefStatusOption) => Promise<boolean>; onClose: () => void }) {
  const storageError = useWorkspaceUi((state) => state.error);
  const [saveFailed, setSaveFailed] = useState(false);
  const [name, setName] = useState("");
  const [status, setStatus] = useState<BriefStatusOption["status"]>("unclear");
  const [error, setError] = useState("");
  return <DashboardDialog title="New status" onClose={onClose} showStorageError={false} className={`${styles.writingDialog} ${styles.headingDialog}`}><AsyncForm className={styles.writingForm} showPendingStatus={false} onSubmit={async (event) => {
    event.preventDefault();
    const label = name.trim();
    setSaveFailed(false);
    if (!label) { setError("Enter a status name."); return; }
    if (options.some((option) => option.label.toLowerCase() === label.toLowerCase())) { setError("This status already exists."); return; }
    if (!await onSave({ label, status })) { setSaveFailed(true); setError("Could not create the status. Try again."); return; }
    onClose();
  }}>{(pending) => <><label htmlFor="new-status-name">Status name</label><input id="new-status-name" value={name} onChange={(event) => { setName(event.target.value); setError(""); }} maxLength={40} required placeholder="e.g. In review" /><label htmlFor="new-status-type">Status value</label><select id="new-status-type" value={status} onChange={(event) => setStatus(event.target.value as BriefStatusOption["status"])}>{detailStatuses.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select>{error && <p className={styles.error} role="alert">{saveFailed ? storageError || error : error}</p>}<div className={styles.writingActions}><button type="button" className={styles.secondary} onClick={onClose} disabled={pending}>Cancel</button><button type="submit" className={styles.primary} disabled={pending}>{pending ? "Creating status…" : "Create status"}</button></div></>}</AsyncForm></DashboardDialog>;
}

function DeleteStatusDialog({ label, fallback, onSave, onClose }: { label: string; fallback: string; onSave: () => Promise<boolean>; onClose: () => void }) {
  const storageError = useWorkspaceUi((state) => state.error);
  const [error, setError] = useState("");
  return <DashboardDialog title="Delete status?" onClose={onClose} showStorageError={false} className={styles.detailConfirmationDialog}><AsyncForm showPendingStatus={false} onSubmit={async (event) => {
    event.preventDefault();
    if (!await onSave()) { setError("Could not delete this status. Try again."); return; }
    onClose();
  }}>{(pending) => <><p className={styles.confirmationDescription}>Delete &quot;{label}&quot;? Details using it will move to &quot;{fallback}&quot;.</p>{error && <p className={styles.editorError} role="alert">{storageError || error}</p>}<div className={styles.confirmationButtons}><button type="button" className={styles.secondary} onClick={onClose}>Cancel</button><button type="submit" className={styles.deleteDetail} disabled={pending}>{pending ? "Deleting…" : "Delete status"}</button></div></>}</AsyncForm></DashboardDialog>;
}

function NewHeadingDialog({ sections, onSave, onClose }: { sections: string[]; onSave: (name: string) => Promise<boolean>; onClose: () => void }) {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  return <DashboardDialog title="New heading" onClose={onClose} showStorageError={false} className={`${styles.writingDialog} ${styles.headingDialog}`}><AsyncForm showPendingStatus={false} className={styles.writingForm} onSubmit={async (event) => {
    event.preventDefault();
    const next = name.trim();
    if (!next) { setError("Enter a heading name."); return; }
    if (sections.some((section) => section.toLowerCase() === next.toLowerCase())) { setError("This heading already exists. Choose it from the category menu."); return; }
    if (!await onSave(next)) { setError("Could not create the heading. Try again."); return; }
    onClose();
  }}>{(pending) => <><label htmlFor="new-heading-name">Heading name</label><input id="new-heading-name" value={name} onChange={(event) => { setName(event.target.value); setError(""); }} required maxLength={80} placeholder="e.g. Content" /><p>This detail will move into the new heading.</p>{error && <p className={styles.error} role="alert">{error}</p>}<div className={styles.writingActions}><button type="button" className={styles.secondary} disabled={pending} onClick={onClose}>Cancel</button><button type="submit" className={styles.primary} disabled={pending}>{pending ? "Creating heading…" : "Create heading"}</button></div></>}</AsyncForm></DashboardDialog>;
}

function GroupDialog({ section, sections, action, count, onSave, onClose }: { section: string; sections: string[]; action: "rename" | "delete"; count: number; onSave: (name: string) => Promise<boolean>; onClose: () => void }) {
  const [name, setName] = useState(section);
  const [error, setError] = useState("");
  return <DashboardDialog title={action === "delete" ? "Delete group" : "Rename group"} onClose={onClose} className={styles.writingDialog}><AsyncForm className={styles.writingForm} onSubmit={async (event) => {
    event.preventDefault();
    if (!name.trim()) { setError("Enter a group name."); return; }
    if (action === "rename" && name.trim() !== section && sections.includes(name.trim())) { setError("A group with this name already exists. Choose another name."); return; }
    if (!await onSave(name.trim())) { setError("Could not save this change. Try again."); return; }
    onClose();
  }}>{(pending) => <>{action === "delete" ? <p>Delete &quot;{section}&quot; and its {count} {count === 1 ? "detail" : "details"}, including notes and attachments?</p> : <><label htmlFor="group-name">Group name</label><input id="group-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} /></>}{error && <p className={styles.error} role="alert">{error}</p>}<div className={styles.writingActions}><button type="button" className={styles.secondary} onClick={onClose}>Cancel</button><button type="submit" disabled={pending} aria-busy={pending} className={action === "delete" ? styles.deleteDetail : styles.primary}>{pending ? action === "delete" ? "Deleting…" : "Saving…" : action === "delete" ? "Delete group" : "Save name"}</button></div></>}</AsyncForm></DashboardDialog>;
}

