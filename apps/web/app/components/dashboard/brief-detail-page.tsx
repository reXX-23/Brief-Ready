"use client";

import { AsyncForm } from "../shared/async-form";

import { WorkspaceLink as Link } from "../../../features/workspaces/navigation";
import { useWorkspaceRouter as useRouter } from "../../../features/workspaces/navigation";
import { useRef, useState } from "react";
import type { FormEvent } from "react";
import Icon from "./icons";
import { Pill } from "../shared/pill";
import BriefDetailTable from "./brief-detail-table";
import BriefPeople from "../../../features/invitations/brief-people";
import { SegmentedControl, SegmentedControlItem } from "./segmented-control";
import BriefScopeOverview from "./brief-scope-overview";
import BriefPreview from "./brief-preview";
import { BriefWritingDialog, ProjectWritingDialog } from "./brief-writing-dialog";
import { answeredCount, briefMarkdown, getBriefQuestions } from "./brief-fields";
import { useWorkspace } from "./workspace-store";
import type { Brief, BriefQuestion } from "./workspace-store";
import styles from "./brief-detail.module.css";
import ShareButton from "../../../features/invitations/share-button";
import { useAuthUser } from "../../../features/auth/hooks";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { briefInvitationBlockedReason, invitationApi } from "../../../features/invitations/api";
import BriefReadOnlyDetails from "./brief-read-only-details";
import { detailStatus, getStatusOptions } from "./brief-detail-options";
import type { BriefColumnLabels, BriefStatusOption } from "./workspace-types";
import { searchBriefDetails } from "./brief-detail-search";
import { useAccountPlan } from "../../../features/plans/hooks";
import { plansApi } from "../../../features/plans/api";
import BriefPageSkeleton from "./brief-page-skeleton";

type Mode = "edit" | "preview";

export default function BriefDetailPage({ briefId, mode, detailId }: { briefId: string; mode: Mode; detailId?: string }) {
  const { workspace, saveBrief, hydrated } = useWorkspace();
  const { data: user } = useAuthUser();
  const brief = workspace.briefs.find((item) => item.id === briefId);
  if (!hydrated) return <BriefPageSkeleton view={detailId ? "editor" : mode === "preview" ? "preview" : "details"} />;
  if (!brief) return <ScopedBriefDocument briefId={briefId} mode={mode} detailId={detailId} />;
  const role = workspace.accessMembers.find((member) => member.userId === user?.id)?.role;
  return <BriefDocument key={`${brief.id}-${mode}`} brief={brief} mode={mode} detailId={detailId} onSave={saveBrief} readOnly={role === "viewer"} />;
}

function ScopedBriefDocument({ briefId, mode, detailId }: { briefId: string; mode: Mode; detailId?: string }) {
  const { data: user } = useAuthUser();
  const client = useQueryClient();
  const key = ["shared-briefs", user?.id, briefId];
  const query = useQuery({ queryKey: key, enabled: !!user, queryFn: () => invitationApi.brief(briefId), retry: false, refetchOnWindowFocus: false });
  const save = useMutation({ mutationKey: ["workspace-write", user?.id, "shared", briefId], mutationFn: invitationApi.save, retry: false, gcTime: 0,
    onSuccess: (document) => { client.setQueryData(key, { document, canEdit: true }); void client.invalidateQueries({ queryKey: ["shared-briefs", user?.id, "guest-list"] }); } });
  if (query.error) return <section className={styles.missing}><Icon name="brief" size={36} /><h1>Brief unavailable</h1><p role="alert">{query.error.message}</p><Link className={styles.secondary} href="/dashboard/briefs">Back to briefs</Link></section>;
  if (!query.data) return <BriefPageSkeleton view={detailId ? "editor" : mode === "preview" ? "preview" : "details"} />;
  return <>{save.error && <p className={styles.error} role="alert">{save.error.message}</p>}
    <BriefDocument key={`${briefId}-${mode}`} brief={query.data.document} mode={mode} detailId={detailId} shared readOnly={!query.data.canEdit} onSave={async (document) => {
      if (!query.data.canEdit) return null;
      try { return await save.mutateAsync(document); } catch { return null; }
    }} />
  </>;
}

export function BriefDocument({ brief, mode, onSave, detailId, embedded = false, readOnly = false, shared = false }: { brief: Brief; mode: Mode; onSave: (brief: Brief) => Promise<Brief | null>; detailId?: string; embedded?: boolean; readOnly?: boolean; shared?: boolean }) {
  const account = useAccountPlan();
  const latestBrief = useRef(brief);
  const updateQueue = useRef(Promise.resolve(true));
  const { workspace } = useWorkspace();
  const { data: user } = useAuthUser();
  const accessRole = workspace.accessMembers.find((member) => member.userId === user?.id)?.role;
  const router = useRouter();
  const [version, setVersion] = useState(brief.version);
  const [columnLabels, setColumnLabels] = useState<BriefColumnLabels | undefined>(brief.columnLabels);
  const [searchQuery, setSearchQuery] = useState("");
  const [title, setTitle] = useState(brief.title);
  const [request, setRequest] = useState(brief.request);
  const [answers, setAnswers] = useState(brief.answers ?? {});
  const [questions, setQuestions] = useState<BriefQuestion[]>(() => getBriefQuestions(brief).map((question) => ({ ...question })));
  const [message, setMessage] = useState("");
  const [openDetail, setOpenDetail] = useState<{ question: BriefQuestion; isNew: boolean } | null>(null);
  const [projectOpen, setProjectOpen] = useState(false);
  const [error, setError] = useState("");
  const [embeddedPreview, setEmbeddedPreview] = useState(mode === "preview");
  const editing = !readOnly && (embedded ? !embeddedPreview : mode === "edit");
  const viewingDetails = readOnly && !embeddedPreview;
  const draft = { ...brief, version, title: title.trim(), request: request.trim(), answers, questions, columnLabels };
  const statusChoices = getStatusOptions(questions, brief.statusOptions);
  const matchingQuestions = searchBriefDetails(questions, answers, searchQuery);
  const searching = !!searchQuery.trim();
  const completed = answeredCount(draft);
  const detailHref = `/dashboard/briefs/${encodeURIComponent(brief.id)}`;
  const modified = title !== brief.title || request !== brief.request || questions.some((question) => (answers[question.id] ?? "") !== (brief.answers?.[question.id] ?? "")) || JSON.stringify(questions) !== JSON.stringify(getBriefQuestions(brief));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    if (submitter instanceof HTMLButtonElement && submitter.value === "preview" && !account.allow("preview")) return;
    if (!modified && submitter instanceof HTMLButtonElement && submitter.value === "preview") { if (embedded) setEmbeddedPreview(true); else router.push(`${detailHref}/preview`); return; }
    if (!draft.title) { setError("Give your brief a title before saving."); return; }
    if (!await persist({ ...draft, questions: questions.filter((question) => question.label.trim()), updatedAt: new Date().toISOString() })) { setError("Your changes could not be saved. Please try again."); return; }
    setTitle(draft.title); setRequest(draft.request);
    setError(""); setMessage("All changes saved.");
    if (submitter instanceof HTMLButtonElement && submitter.value === "preview") { if (embedded) setEmbeddedPreview(true); else router.push(`${detailHref}/preview`); }
  }

  async function persist(next: Brief) {
    if (readOnly) return false;
    const saved = await onSave({ ...next, version: latestBrief.current.version, updatedAt: new Date().toISOString() });
    if (!saved) return false;
    latestBrief.current = saved;
    setVersion(saved.version);
    setColumnLabels(saved.columnLabels);
    setTitle(saved.title); setRequest(saved.request); setAnswers(saved.answers ?? {});
    setQuestions(getBriefQuestions(saved).map((question) => ({ ...question })));
    setError(""); setMessage("All changes saved.");
    return true;
  }

  function saveDetail(question: BriefQuestion, answer: string) {
    const exists = questions.some((item) => item.id === question.id);
    return persist({ ...draft, questions: exists ? questions.map((item) => item.id === question.id ? question : item) : [...questions, question], answers: { ...answers, [question.id]: answer } });
  }

  function updateDetail(updated: BriefQuestion, answer?: string) {
    const original = questions.find((question) => question.id === updated.id);
    const changes = Object.fromEntries(Object.entries(updated).filter(([key, value]) => !Object.is(original?.[key as keyof BriefQuestion], value)));
    const operation = updateQueue.current.then(async () => {
      const current = latestBrief.current;
      const currentQuestions = getBriefQuestions(current);
      const nextQuestions = currentQuestions.map((question) => question.id === updated.id ? { ...question, ...changes } : question);
      return persist({ ...current, sections: [...new Set([...(current.sections ?? []), ...currentQuestions.map((question) => question.section), ...nextQuestions.map((question) => question.section)])], questions: nextQuestions, answers: answer === undefined ? current.answers : { ...current.answers, [updated.id]: answer } });
    }).catch(() => false);
    updateQueue.current = operation;
    return operation;
  }

  function renameColumn(column: keyof BriefColumnLabels, label: string) {
    const operation = updateQueue.current.then(() => {
      const current = latestBrief.current;
      return persist({ ...current, columnLabels: { ...current.columnLabels, [column]: label } });
    }).catch(() => false);
    updateQueue.current = operation;
    return operation;
  }

  function createStatus(questionId: string, option: BriefStatusOption) {
    const operation = updateQueue.current.then(async () => {
      const current = latestBrief.current;
      const currentQuestions = getBriefQuestions(current);
      const options = getStatusOptions(currentQuestions, current.statusOptions);
      if (options.length >= 50 || options.some((item) => item.label.toLowerCase() === option.label.toLowerCase())) return false;
      return persist({ ...current, statusOptions: [...options, option], questions: currentQuestions.map((question) => question.id === questionId ? { ...question, status: option.status, statusLabel: option.label } : question) });
    }).catch(() => false);
    updateQueue.current = operation;
    return operation;
  }

  function removeStatus(label: string) {
    if (["confirmed", "unclear", "missing"].includes(label.toLowerCase())) return Promise.resolve(false);
    const operation = updateQueue.current.then(async () => {
      const current = latestBrief.current;
      const currentQuestions = getBriefQuestions(current);
      const options = getStatusOptions(currentQuestions, current.statusOptions).filter((option) => option.label !== label);
      const fallback = options[0];
      if (!fallback) return false;
      return persist({ ...current, statusOptions: options, questions: currentQuestions.map((question) => detailStatus(question, current.answers?.[question.id] ?? "").label === label ? { ...question, status: fallback.status, statusLabel: fallback.label } : question) });
    }).catch(() => false);
    updateQueue.current = operation;
    return operation;
  }

  async function exportDocument() {
    if (!account.allow("export")) return;
    try { await plansApi.require("export"); } catch { return; }
    const url = URL.createObjectURL(new Blob([briefMarkdown(draft)], { type: "text/markdown;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${draft.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 60) || "project"}-brief.md`;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function openDetailPage(question: BriefQuestion) {
    router.push(`${detailHref}/details/${encodeURIComponent(question.id)}`);
  }

  if (detailId && !readOnly) {
    const question = questions.find((item) => item.id === detailId);
    if (!question) return <section className={styles.missing}><h1>Detail unavailable</h1><Link className={styles.secondary} href={detailHref}>Back to brief</Link></section>;
    return <BriefWritingDialog key={question.id} layout="page" briefTitle={title} statusOptions={statusChoices} sectionNames={[...new Set([...(brief.sections ?? []), ...questions.map((item) => item.section)])]} question={question} answer={answers[question.id] ?? ""} isNew={false} onSave={saveDetail} onRemove={() => persist({ ...draft, questions: questions.filter((item) => item.id !== question.id), answers: Object.fromEntries(Object.entries(answers).filter(([id]) => id !== question.id)) })} onClose={() => router.push(detailHref)} />;
  }

  return <div className={`${styles.page} ${embedded ? styles.embedded : ""}`}>
    {!embedded && <div className={styles.topBar}><Link href="/dashboard/briefs" className={styles.backToBriefs}><Icon name="arrow" size={15} />Back to briefs</Link><div className={styles.actions}><BriefPeople brief={draft} onContributorsChange={editing && !shared ? (members) => persist({ ...draft, members }) : undefined} />{!shared && !readOnly && (accessRole === "owner" || accessRole === "admin") && <ShareButton workspaceId={workspace.id} briefId={brief.id} owner={accessRole === "owner"} invitationBlockedReason={briefInvitationBlockedReason(draft)} />}</div></div>}
    <header className={styles.header}>
      <div><div className={styles.headerTitle}><h1>{editing ? <button type="button" className={styles.titleEdit} onClick={() => setProjectOpen(true)} title="Edit project title and background">{title || "Untitled brief"}</button> : title || "Untitled brief"}</h1>{(editing || viewingDetails) && <Pill tone={readOnly ? "neutral" : "green"} dot>{readOnly ? "View only" : shared ? "Shared brief · Editor" : "Editable brief"}</Pill>}</div><p>{readOnly ? "Open a detail to view its notes and attachments. You have read-only access." : editing ? "Click a detail to open its notes. Keep what helps and make it your own." : "Your project details, ready to review and share."}</p></div>
      <div className={styles.actions}>{!editing && <>{!readOnly && (embedded ? <button type="button" className={styles.secondary} onClick={() => setEmbeddedPreview(false)}><Icon name="compose" size={17} />Edit brief</button> : <Link href={detailHref} className={styles.secondary}><Icon name="compose" size={17} />Edit brief</Link>)}<button type="button" className={styles.primary} onClick={exportDocument}><Icon name="download" size={17} />Export brief</button></>}</div>
    </header>
    <div className={styles.detailNavigation}>
    <SegmentedControl label="Brief view" className={styles.tabs}>{embedded || readOnly ? <SegmentedControlItem active={editing || viewingDetails} label="Details" icon="table" onClick={() => setEmbeddedPreview(false)} /> : <SegmentedControlItem href={detailHref} active={editing || viewingDetails} label="Details" icon="table" />}{editing ? <SegmentedControlItem type="submit" form="brief-editor" name="intent" value="preview" label="Preview" icon="brief" /> : embedded || readOnly ? <SegmentedControlItem active={embeddedPreview} label="Preview" icon="brief" onClick={() => setEmbeddedPreview(true)} /> : <SegmentedControlItem href={`${detailHref}/preview`} active={mode === "preview"} label="Preview" icon="brief" />}</SegmentedControl>
    {(editing || viewingDetails) && <div className={styles.detailSearchToolbar}>
      <label className={styles.detailSearch}><Icon name="search" size={18} /><input type="search" aria-label="Search brief details" placeholder="Search titles, notes, categories…" value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />{searchQuery && <button type="button" onClick={() => setSearchQuery("")} aria-label="Clear detail search">Clear</button>}</label>
      {searching && <span className={styles.detailSearchCount} role="status">{matchingQuestions.length} of {questions.length} details</span>}
    </div>}
    </div>
    {(editing || viewingDetails) && <div className={styles.documentMeta}><Pill tone="blue">{brief.category}</Pill>{brief.templateName && <Pill tone="purple">Built-in template</Pill>}<Pill tone={editing && modified ? "amber" : "neutral"}>{editing && modified ? "Unsaved changes" : "Saved"}</Pill><span>{completed} details added</span></div>}


    {(editing || viewingDetails) && searching && !matchingQuestions.length && <p className={styles.detailSearchEmpty}>No details match “{searchQuery.trim()}”. Try another search.</p>}
    {error && <p className={styles.error} role="alert">{error}</p>}
    <p className={styles.saveMessage} role="status">{!modified && message}</p>
    {viewingDetails ? <>
      {!brief.planning && request.trim() && <section className={styles.context}><h2>Project overview</h2><p className={styles.readOnlyNotes}>{request}</p></section>}
      <BriefReadOnlyDetails columnLabels={columnLabels} sectionNames={searching ? [...new Set(matchingQuestions.map((question) => question.section))] : brief.sections} questions={matchingQuestions} answers={answers} searching={searching} />
    </> : editing ? <AsyncForm id="brief-editor" onSubmit={submit}>
      <BriefScopeOverview questions={matchingQuestions} answers={answers} onOpen={openDetailPage} />
      <BriefDetailTable searchQuery={searchQuery} columnLabels={columnLabels} onRenameColumn={renameColumn} onRenameGroup={(section, name) => persist({ ...draft, sections: [...new Set([...(brief.sections ?? []).map((entry) => entry === section ? name : entry), ...questions.map((q) => q.section === section ? name : q.section)])], questions: questions.map((question) => question.section === section ? { ...question, section: name, pillLabel: !question.pillLabel || question.pillLabel === section ? name : question.pillLabel } : question) })} onRemoveGroup={(section) => {
        const removed = new Set(questions.filter((question) => question.section === section).map((question) => question.id));
        return persist({ ...draft, sections: (brief.sections ?? []).filter((entry) => entry !== section), questions: questions.filter((question) => !removed.has(question.id)), answers: Object.fromEntries(Object.entries(answers).filter(([id]) => !removed.has(id))) });
      }} statusOptions={statusChoices} onCreateStatus={createStatus} onRemoveStatus={removeStatus} sectionNames={brief.sections} questions={questions} answers={answers} updatedAt={brief.updatedAt ?? brief.createdAt} onUpdate={updateDetail} onOpen={openDetailPage} onAdd={(section) => setOpenDetail({ question: { id: crypto.randomUUID(), section, label: "", hint: "" }, isNew: true })} />
    </AsyncForm> : <BriefPreview brief={draft} />}
    {openDetail && <BriefWritingDialog key={openDetail.question.id} question={openDetail.question} statusOptions={statusChoices} sectionNames={[...new Set([...(brief.sections ?? []), ...questions.map((item) => item.section)])]} answer={answers[openDetail.question.id] ?? ""} isNew={openDetail.isNew} onSave={saveDetail} onRemove={() => persist({ ...draft, questions: questions.filter((question) => question.id !== openDetail.question.id), answers: Object.fromEntries(Object.entries(answers).filter(([id]) => id !== openDetail.question.id)) })} onClose={() => setOpenDetail(null)} />}
    {projectOpen && <ProjectWritingDialog title={title} request={request} onSave={(name, context) => persist({ ...draft, title: name, request: context })} onClose={() => setProjectOpen(false)} />}
  </div>;
}

