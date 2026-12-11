"use client";

import { useEffect, useId, useRef, useState } from "react";
import Image from "next/image";
import DashboardDialog from "./dashboard-dialog";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control";
import { Pill } from "../shared/pill";
import { PillDropdown } from "../shared/pill-dropdown";
import { Table } from "../shared/table";
import Icon from "./icons";
import type { IconName } from "./icons";
import { detailCategories, detailStatuses, detailTone, detailStatus } from "./brief-detail-options";

const detailDateFormatter = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
import type { BriefQuestion } from "./workspace-store";
import styles from "./brief-detail.module.css";

export default function BriefDetailTable({ questions, answers, updatedAt, onOpen, onAdd, onUpdate, onRenameGroup, onRemoveGroup }: { questions: BriefQuestion[]; answers: Record<string, string>; updatedAt?: string; onOpen: (question: BriefQuestion) => void; onAdd: (section: string) => void; onUpdate: (question: BriefQuestion) => boolean; onRenameGroup: (section: string, name: string) => boolean; onRemoveGroup: (section: string) => boolean }) {
  const [view, setView] = useState<"table" | "cards">("table");
  const [groupAction, setGroupAction] = useState<{ section: string; action: "rename" | "delete" } | null>(null);
  const date = updatedAt ? new Date(updatedAt) : null;
  const dateLabel = date && !Number.isNaN(date.getTime()) ? detailDateFormatter.format(date) : null;
  const sections = [...new Set(questions.map((question) => question.section))];
  function addGroup(nextView: "table" | "cards") {
    setView(nextView);
    let number = 1;
    while (sections.includes(`New group ${number}`)) number++;
    onAdd(nextView === "cards" && sections.length ? sections[0]! : `New group ${number}`);
  }
  return <><div className={styles.detailViewToolbar}><h2>Brief details</h2><DetailDropdown label="Add" menuLabel="Add to brief" options={[{ label: "Add table", icon: "table", onSelect: () => addGroup("table") }, { label: "Add card", icon: "grid", onSelect: () => addGroup("cards") }]} /><SegmentedControl label="Detail view"><SegmentedControlItem active={view === "table"} onClick={() => setView("table")} label="Table" icon="table" /><SegmentedControlItem active={view === "cards"} onClick={() => setView("cards")} label="Cards" icon="grid" /></SegmentedControl></div><div className={styles.detailGroups}>{sections.map((section) => <section key={section} aria-label={`${section} details`}>
    <div className={styles.groupHeading}><Icon name={section === "Planning" ? "workflow" : "brief"} size={19} /><h2>{section}</h2><Pill>{questions.filter((question) => question.section === section).length} {questions.filter((question) => question.section === section).length === 1 ? "detail" : "details"}</Pill><DetailDropdown kebab label="Actions" menuLabel={`Actions for ${section}`} options={[{ label: "Rename", icon: "compose", onSelect: () => setGroupAction({ section, action: "rename" }) }, { label: "Delete", icon: "trash", onSelect: () => setGroupAction({ section, action: "delete" }) }]} /></div>
    <div className={styles.tableViewLabel}><Icon name={view === "table" ? "table" : "grid"} size={13} />{view === "table" ? "Table" : "Cards"}</div>
    {view === "cards" ? <><div className={styles.detailCardGrid}>{questions.filter((question) => question.section === section).map((question) => <button key={question.id} type="button" className={styles.detailCard} onClick={() => onOpen(question)} aria-label={`Edit ${question.label} in card`}><h3>{question.label}</h3><span className={styles.detailCardMeta}><Pill tone={detailStatus(question, answers[question.id] ?? "").tone} dot>{detailStatus(question, answers[question.id] ?? "").label}</Pill><Pill tone={detailTone(question)}>{question.pillLabel || question.section}</Pill>{dateLabel && <time dateTime={updatedAt}>{dateLabel}</time>}</span><p>{answers[question.id]?.trim() || (question.attachments?.length ? `${question.attachments.length} attachments` : "Add notes for this detail")}</p><DetailCardImage question={question} /><span className={styles.scopeCardAction}>Open detail<Icon name="arrow" size={15} /></span></button>)}</div><button className={`${styles.addQuestion} ${styles.cardAddDetail}`} type="button" onClick={() => onAdd(section)}><Icon name="plus" size={14} />Add detail</button></> : <Table caption={`${section} details. Open a detail to edit its notes.`} className={styles.simpleTable}>
      <thead><tr><th scope="col">Detail</th><th scope="col">Notes</th><th scope="col">Category</th><th scope="col">Status</th></tr></thead>
      <tbody>{questions.filter((question) => question.section === section).map((question) => <tr key={question.id}>
        <th scope="row"><button className={styles.openDetail} type="button" onClick={() => onOpen(question)} aria-label={`Edit ${question.label}`}><Icon name="brief" size={17} /><span>{question.label}</span><small>OPEN</small></button></th>
        <td><button className={`${styles.notePreview} ${!answers[question.id]?.trim() ? styles.emptyNote : ""}`} type="button" onClick={() => onOpen(question)} aria-label={`Edit notes for ${question.label}`}><span>{answers[question.id]?.trim() || (question.attachments?.length ? `${question.attachments.length} attachments` : "Add notes")}</span>{!!question.attachments?.length && <small className={styles.inlineFiles}><Icon name="attachment" size={12} />{question.attachments.length} files</small>}</button></td>
        <td className={styles.pillCell}><PillDropdown id={`category-${question.id}`} label={`Change category for ${question.label}`} menuLabel="Category" value={question.section} options={[...new Set([...detailCategories, question.section])].map((category) => ({ value: category, label: category, tone: detailTone({ ...question, section: category, tone: undefined }) }))} onValueChange={(category) => onUpdate({ ...question, section: category, pillLabel: category })}><Pill tone={detailTone(question)}>{question.pillLabel || section}</Pill></PillDropdown></td>
        <td className={styles.pillCell}><PillDropdown id={`status-${question.id}`} label={`Change status for ${question.label}`} menuLabel="Status" value={detailStatus(question, answers[question.id] ?? "").value} options={detailStatuses.map((status) => ({ ...status, dot: true }))} onValueChange={(value) => { const status = detailStatuses.find((option) => option.value === value); return status ? onUpdate({ ...question, status: status.value, statusLabel: status.label }) : false; }}><Pill tone={detailStatus(question, answers[question.id] ?? "").tone} dot>{detailStatus(question, answers[question.id] ?? "").label}</Pill></PillDropdown></td>
      </tr>)}</tbody>
      <tfoot><tr><td colSpan={4}><button className={styles.addQuestion} type="button" onClick={() => onAdd(section)}><Icon name="plus" size={14} />Add detail</button></td></tr></tfoot>
    </Table>}
  </section>)}</div>{!sections.length && <p className={styles.emptyDetails}>Add a table or card to start your brief.</p>}{groupAction && <GroupDialog key={`${groupAction.action}-${groupAction.section}`} section={groupAction.section} sections={sections} action={groupAction.action} count={questions.filter((question) => question.section === groupAction.section).length} onSave={(name) => groupAction.action === "delete" ? onRemoveGroup(groupAction.section) : onRenameGroup(groupAction.section, name)} onClose={() => setGroupAction(null)} />}</>;

}

function DetailCardImage({ question }: { question: BriefQuestion }) {
  const image = question.attachments?.find((file) => file.kind === "image");
  return image ? <Image className={styles.detailCardImage} src={image.dataUrl} alt={image.name} width={480} height={240} unoptimized /> : null;
}

function GroupDialog({ section, sections, action, count, onSave, onClose }: { section: string; sections: string[]; action: "rename" | "delete"; count: number; onSave: (name: string) => boolean; onClose: () => void }) {
  const [name, setName] = useState(section);
  const [error, setError] = useState("");
  return <DashboardDialog title={action === "delete" ? "Delete group" : "Rename group"} onClose={onClose} className={styles.writingDialog}><form className={styles.writingForm} onSubmit={(event) => {
    event.preventDefault();
    if (!name.trim()) { setError("Enter a group name."); return; }
    if (action === "rename" && name.trim() !== section && sections.includes(name.trim())) { setError("A group with this name already exists. Choose another name."); return; }
    if (!onSave(name.trim())) { setError("Could not save this change. Try again."); return; }
    onClose();
  }}>{action === "delete" ? <p>Delete &quot;{section}&quot; and its {count} {count === 1 ? "detail" : "details"}, including notes and attachments?</p> : <><label htmlFor="group-name">Group name</label><input id="group-name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={80} /></>}{error && <p className={styles.error} role="alert">{error}</p>}<div className={styles.writingActions}><button type="button" className={styles.secondary} onClick={onClose}>Cancel</button><button type="submit" className={action === "delete" ? styles.deleteDetail : styles.primary}>{action === "delete" ? "Delete group" : "Save name"}</button></div></form></DashboardDialog>;
}

function DetailDropdown({ label, menuLabel, options, kebab = false }: { kebab?: boolean; label: string; menuLabel: string; options: { label: string; icon: IconName; onSelect: () => void }[] }) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  useEffect(() => {
    if (!open) return;
    function outside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", outside);
    root.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  return <div ref={root} className={styles.groupMenu} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }} onKeyDown={(event) => {
    if (event.key === "Escape") { event.preventDefault(); setOpen(false); trigger.current?.focus(); }
    if (open && ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
      event.preventDefault();
      const items = Array.from(root.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []);
      const index = items.indexOf(document.activeElement as HTMLButtonElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1 : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
      items[next]?.focus();
    }
  }}><button ref={trigger} type="button" className={`${styles.groupMenuTrigger} ${kebab ? styles.kebabTrigger : ""}`} aria-label={menuLabel} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen(!open)} onKeyDown={(event) => { if (!open && ["ArrowDown", "ArrowUp"].includes(event.key)) { event.preventDefault(); setOpen(true); } }}>{kebab ? <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="12" cy="19" r="1.8" /></svg> : <>{label}<Icon name="chevron" size={14} /></>}</button>{open && <div id={menuId} role="menu" aria-label={menuLabel} className={styles.groupMenuOptions}>{options.map((option) => <button key={option.label} type="button" role="menuitem" onClick={() => { setOpen(false); option.onSelect(); }}><Icon name={option.icon} size={15} />{option.label}</button>)}</div>}</div>;
}
