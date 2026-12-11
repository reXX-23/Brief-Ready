"use client";

import { AsyncForm } from "../shared/async-form";

import { WorkspaceLink as Link } from "../../../features/workspaces/navigation";
import { useWorkspaceRouter as useRouter } from "../../../features/workspaces/navigation";
import { useState } from "react";
import type { FormEvent } from "react";
import Icon from "./icons";
import { Pill } from "../shared/pill";
import BriefDetailTable from "./brief-detail-table";
import BriefMembers from "./brief-members";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control";
import BriefScopeOverview from "./brief-scope-overview";
import { BriefAttachmentPreview } from "./brief-attachments";
import { BriefWritingDialog, ProjectWritingDialog } from "./brief-writing-dialog";
import { answeredCount, briefMarkdown, getBriefQuestions } from "./brief-fields";
import { useWorkspace } from "./workspace-store";
import type { Brief, BriefQuestion } from "./workspace-store";
import styles from "./brief-detail.module.css";

type Mode = "edit" | "preview";

export default function BriefDetailPage({ briefId, mode }: { briefId: string; mode: Mode }) {
  const { workspace, saveBrief, hydrated } = useWorkspace();
  const brief = workspace.briefs.find((item) => item.id === briefId);
  if (!hydrated) return <div className={styles.loading} role="status">Loading your brief...</div>;
  if (!brief) return <section className={styles.missing}><Icon name="brief" size={36} /><h1>Brief not found</h1><p>This brief is not in the selected workspace. Open a brief from your workspace or create a new one.</p><Link className={styles.primary} href="/dashboard/briefs">Back to briefs</Link></section>;
  return <BriefDocument key={`${brief.id}-${mode}`} brief={brief} mode={mode} onSave={saveBrief} />;
}

export function BriefDocument({ brief, mode, onSave, embedded = false }: { brief: Brief; mode: Mode; onSave: (brief: Brief) => Promise<Brief | null>; embedded?: boolean }) {
  const router = useRouter();
  const [version, setVersion] = useState(brief.version);
  const [title, setTitle] = useState(brief.title);
  const [request, setRequest] = useState(brief.request);
  const [answers, setAnswers] = useState(brief.answers ?? {});
  const [questions, setQuestions] = useState<BriefQuestion[]>(() => getBriefQuestions(brief).map((question) => ({ ...question })));
  const [message, setMessage] = useState("");
  const [openDetail, setOpenDetail] = useState<{ question: BriefQuestion; isNew: boolean } | null>(null);
  const [projectOpen, setProjectOpen] = useState(false);
  const [error, setError] = useState("");
  const [embeddedPreview, setEmbeddedPreview] = useState(false);
  const editing = embedded ? !embeddedPreview : mode === "edit";
  const draft = { ...brief, version, title: title.trim(), request: request.trim(), answers, questions };
  const completed = answeredCount(draft);
  const detailHref = `/dashboard/briefs/${encodeURIComponent(brief.id)}`;
  const modified = title !== brief.title || request !== brief.request || questions.some((question) => (answers[question.id] ?? "") !== (brief.answers?.[question.id] ?? "")) || JSON.stringify(questions) !== JSON.stringify(getBriefQuestions(brief));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (!modified && submitter instanceof HTMLButtonElement && submitter.value === "preview") { if (embedded) setEmbeddedPreview(true); else router.push(`${detailHref}/preview`); return; }
    if (!draft.title) { setError("Give your brief a title before saving."); return; }
    if (!await persist({ ...draft, questions: questions.filter((question) => question.label.trim()), updatedAt: new Date().toISOString() })) { setError("Your changes could not be saved. Please try again."); return; }
    setTitle(draft.title); setRequest(draft.request);
    setError(""); setMessage("All changes saved.");
    if (submitter instanceof HTMLButtonElement && submitter.value === "preview") { if (embedded) setEmbeddedPreview(true); else router.push(`${detailHref}/preview`); }
  }

  async function persist(next: Brief) {
    const saved = await onSave({ ...next, version, updatedAt: new Date().toISOString() });
    if (!saved) return false;
    setVersion(saved.version);
    setTitle(saved.title); setRequest(saved.request); setAnswers(saved.answers ?? {});
    setQuestions(getBriefQuestions(saved).map((question) => ({ ...question })));
    setError(""); setMessage("All changes saved.");
    return true;
  }

  function saveDetail(question: BriefQuestion, answer: string) {
    const exists = questions.some((item) => item.id === question.id);
    return persist({ ...draft, questions: exists ? questions.map((item) => item.id === question.id ? question : item) : [...questions, question], answers: { ...answers, [question.id]: answer } });
  }

  function exportDocument() {
    const url = URL.createObjectURL(new Blob([briefMarkdown(draft)], { type: "text/markdown;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${draft.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "project"}-brief.md`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <div className={`${styles.page} ${embedded ? styles.embedded : ""}`}>
    {!embedded && <div className={styles.topBar}><Link href="/dashboard/briefs" className={styles.backToBriefs}><Icon name="arrow" size={15} />Back to briefs</Link>{editing && <BriefMembers brief={draft} label="Members" onSave={(members) => persist({ ...draft, members })} />}</div>}
    <header className={styles.header}>
      <div><div className={styles.headerTitle}><h1>{editing ? <button type="button" className={styles.titleEdit} onClick={() => setProjectOpen(true)} title="Edit project title and background">{title || "Untitled brief"}</button> : title || "Untitled brief"}</h1><Pill tone="green" dot>Editable brief</Pill></div><p>{editing ? "Click a detail to open its notes. Keep what helps and make it your own." : "Your project details, ready to review and share."}</p></div>
      <div className={styles.actions}>{!editing && <>{embedded ? <button type="button" className={styles.secondary} onClick={() => setEmbeddedPreview(false)}><Icon name="compose" size={17} />Edit brief</button> : <Link href={detailHref} className={styles.secondary}><Icon name="compose" size={17} />Edit brief</Link>}<button type="button" className={styles.primary} onClick={exportDocument}><Icon name="download" size={17} />Export brief</button></>}</div>
    </header>
    <SegmentedControl label="Brief view" className={styles.tabs}>{embedded ? <SegmentedControlItem active={editing} label="Details" icon="table" onClick={() => setEmbeddedPreview(false)} /> : <SegmentedControlItem href={detailHref} active={editing} label="Details" icon="table" />}{editing ? <SegmentedControlItem type="submit" form="brief-editor" name="intent" value="preview" label="Preview" icon="brief" /> : embedded ? <SegmentedControlItem active label="Preview" icon="brief" onClick={() => setEmbeddedPreview(true)} /> : <SegmentedControlItem href={`${detailHref}/preview`} active label="Preview" icon="brief" />}</SegmentedControl>
    <div className={styles.documentMeta}><Pill tone="blue">{brief.category}</Pill>{brief.templateName && <Pill tone="purple">Built-in template</Pill>}<Pill tone={editing && modified ? "amber" : "neutral"}>{editing && modified ? "Unsaved changes" : "Saved"}</Pill><span>{completed} details added</span></div>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <p className={styles.saveMessage} role="status">{!modified && message}</p>
    {editing ? <AsyncForm id="brief-editor" onSubmit={submit}>
      <BriefScopeOverview questions={questions} answers={answers} onOpen={(question) => setOpenDetail({ question, isNew: false })} />
      <BriefDetailTable onRenameGroup={(section, name) => persist({ ...draft, questions: questions.map((question) => question.section === section ? { ...question, section: name, pillLabel: !question.pillLabel || question.pillLabel === section ? name : question.pillLabel } : question) })} onRemoveGroup={(section) => {
        const removed = new Set(questions.filter((question) => question.section === section).map((question) => question.id));
        return persist({ ...draft, questions: questions.filter((question) => !removed.has(question.id)), answers: Object.fromEntries(Object.entries(answers).filter(([id]) => !removed.has(id))) });
      }} questions={questions} answers={answers} updatedAt={brief.updatedAt ?? brief.createdAt} onUpdate={(updated) => persist({ ...draft, questions: questions.map((question) => question.id === updated.id ? updated : question) })} onOpen={(question) => setOpenDetail({ question, isNew: false })} onAdd={(section) => setOpenDetail({ question: { id: crypto.randomUUID(), section, label: "", hint: "" }, isNew: true })} />
    </AsyncForm> : <article className={styles.preview} aria-label="Brief preview"><header><span className={styles.previewKicker}>PROJECT BRIEF</span><h2>{brief.title}</h2><p>{brief.category} project</p></header>{brief.request.trim() && <section><h3>Original request</h3><p>{brief.request}</p></section>}{questions.filter((question) => answers[question.id]?.trim() || question.attachments?.length).map((question) => <section key={question.id}><Pill tone={question.tone}>{question.pillLabel || question.section}</Pill><h3>{question.label}</h3>{answers[question.id]?.trim() && <p>{answers[question.id]}</p>}<BriefAttachmentPreview files={question.attachments ?? []} /></section>)}</article>}
    {openDetail && <BriefWritingDialog key={openDetail.question.id} question={openDetail.question} answer={answers[openDetail.question.id] ?? ""} isNew={openDetail.isNew} onSave={saveDetail} onRemove={() => persist({ ...draft, questions: questions.filter((question) => question.id !== openDetail.question.id), answers: Object.fromEntries(Object.entries(answers).filter(([id]) => id !== openDetail.question.id)) })} onClose={() => setOpenDetail(null)} />}
    {projectOpen && <ProjectWritingDialog title={title} request={request} onSave={(name, context) => persist({ ...draft, title: name, request: context })} onClose={() => setProjectOpen(false)} />}
  </div>;
}

