"use client";

import { useState } from "react";
import type { BriefColumnLabels, BriefQuestion } from "./workspace-types";
import { Pill } from "../shared/pill";
import { Table } from "../shared/table";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control";
import { detailStatus, detailTone } from "./brief-detail-options";
import { BriefAttachmentPreview } from "./brief-attachments";
import BriefScopeOverview from "./brief-scope-overview";
import DashboardDialog from "./dashboard-dialog";
import Icon from "./icons";
import styles from "./brief-detail.module.css";

export default function BriefReadOnlyDetails({ searching = false, questions, answers, sectionNames = [], columnLabels = {} }: { searching?: boolean; questions: BriefQuestion[]; sectionNames?: string[]; answers: Record<string, string>; columnLabels?: BriefColumnLabels }) {
  const [view, setView] = useState<"table" | "cards">("table");
  const [selected, setSelected] = useState<BriefQuestion | null>(null);
  const groups = [...new Set([...sectionNames, ...questions.map((question) => question.section)])];
  return <>
    <BriefScopeOverview readOnly questions={questions} answers={answers} onOpen={setSelected} />
    <div className={styles.detailViewToolbar}><h2>Brief details</h2><SegmentedControl label="Detail view">
      <SegmentedControlItem active={view === "table"} onClick={() => setView("table")} label="Table" icon="table" />
      <SegmentedControlItem active={view === "cards"} onClick={() => setView("cards")} label="Cards" icon="grid" />
    </SegmentedControl></div>
    <div className={styles.detailGroups}>{groups.map((group) => <section key={group} aria-label={`${group} details`}>
      <div className={styles.groupHeading}><Icon name="brief" size={19} /><h2>{group}</h2><Pill>{questions.filter((question) => question.section === group).length} {questions.filter((question) => question.section === group).length === 1 ? "detail" : "details"}</Pill></div>
      {view === "table" ? <Table caption={`${group} details. Open a detail to read its notes.`} className={styles.simpleTable}>
        <thead><tr><th>{columnLabels.detail ?? "Detail"}</th><th>{columnLabels.notes ?? "Notes"}</th><th>{columnLabels.category ?? "Category"}</th><th>{columnLabels.status ?? "Status"}</th></tr></thead>
        <tbody>{questions.filter((question) => question.section === group).map((question) => <tr key={question.id}>
          <th scope="row"><button type="button" className={styles.openDetail} onClick={() => setSelected(question)} aria-label={`View ${question.label}`}><Icon name="brief" size={17} /><span>{question.label}</span></button></th>
          <td><button type="button" className={styles.notePreview} onClick={() => setSelected(question)} aria-label={`View notes for ${question.label}`}><span>{answers[question.id]?.trim() || (question.attachments?.length ? `${question.attachments.length} attachments` : "No notes yet")}</span>{!!question.attachments?.length && <small className={styles.inlineFiles}><Icon name="attachment" size={12} />{question.attachments.length} files</small>}</button></td>
          <td><Pill tone={detailTone(question)}>{question.pillLabel || group}</Pill></td><td><Pill tone={detailStatus(question, answers[question.id] || "").tone} dot>{detailStatus(question, answers[question.id] || "").label}</Pill></td>
        </tr>)}</tbody>
      </Table> : <div className={styles.detailCardGrid}>{questions.filter((question) => question.section === group).map((question) => <button key={question.id} type="button" className={styles.detailCard} onClick={() => setSelected(question)} aria-label={`View ${question.label} in card`}>
        <h3>{question.label}</h3><span className={styles.detailCardMeta}><Pill tone={detailTone(question)}>{question.pillLabel || group}</Pill><Pill tone="neutral">View only</Pill></span>
        <p>{answers[question.id]?.trim() || "No notes yet"}</p><span className={styles.scopeCardAction}>View details<Icon name="arrow" size={15} /></span>
      </button>)}</div>}
    </section>)}</div>
    {!questions.length && !searching && <p className={styles.emptyDetails}>No details have been added to this brief yet.</p>}
    {selected && <DashboardDialog title={selected.label} showStorageError={false} onClose={() => setSelected(null)} className={`${styles.writingDialog} ${styles.editorDialog}`}>
      <div className={styles.editorBody}><div className={styles.documentMeta}><Pill tone={detailTone(selected)}>{selected.pillLabel || selected.section}</Pill><Pill>View only</Pill></div>
        {selected.hint && <p className={styles.editorIntro}>{selected.hint}</p>}
        <div className={styles.readOnlyNotes}><h3>Notes</h3><p>{answers[selected.id]?.trim() || "No notes have been added."}</p></div>
        <p>{[selected.priority, selected.milestone].filter(Boolean).join(" ? ")}</p>{selected.links?.map((link) => <p key={link}><a href={link} target="_blank" rel="noreferrer">{link}</a></p>)}
        <BriefAttachmentPreview files={selected.attachments || []} />
      </div><footer className={styles.editorFooter}><div className={styles.editorSaveActions}><button type="button" className={styles.secondary} onClick={() => setSelected(null)}>Close</button></div></footer>
    </DashboardDialog>}
  </>;
}
