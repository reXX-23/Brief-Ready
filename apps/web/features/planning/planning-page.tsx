"use client";

import { WorkspaceLink as Link } from "../workspaces/navigation";
import { useWorkspaceRouter as useRouter } from "../workspaces/navigation";
import BriefPeople from "../invitations/brief-people";
import { templates, type Template } from "../../app/components/dashboard/templates";
import { createPlanDraft } from "./lib/create-plan-draft";
import { useMemo, useState, type CSSProperties, type PointerEvent } from "react";
import { backendPlanProvider } from "./api";
import { Button } from "../../app/components/shared/button";
import Icon from "../../app/components/shared/icons";
import { useWorkspace } from "../../app/components/dashboard/workspace-store";
import type { Brief } from "../../app/components/dashboard/workspace-types";
import { usePlanningSession } from "./hooks/use-planning-session";
import { applyPlanningSession } from "./lib/plan-brief";
import { BriefDocument } from "../../app/components/dashboard/brief-detail-page";
import TemplateLibrary from "../../app/components/dashboard/template-library";
import { briefQuestions } from "../../app/components/dashboard/brief-fields";
import { SegmentedControl, SegmentedControlItem } from "../../app/components/dashboard/segmented-control";
import { PlanLoading } from "./components/plan-loading";
import { ChangeComparison } from "./components/change-preview";
import { PlanChat } from "./components/plan-chat";
import type { PlanningSession } from "./types";
import styles from "./planning.module.css";
import LoadingScreen from "../../app/components/shared/loading-screen";

export default function PlanningPage({ briefId }: { briefId: string }) {
  const { workspace, updateBrief, hydrated } = useWorkspace();
  const brief = workspace.briefs.find((entry) => entry.id === briefId);
  if (!hydrated) return <LoadingScreen compact message="Loading your planning workspace…" />;
  if (!brief) return <section className={styles.missing}><Icon name="brief" size={32} /><h1>Plan not found</h1><p>Open a saved brief or start with a new idea.</p><Link href="/dashboard/briefs">Back to briefs</Link></section>;
  return <PlanningWorkspace key={brief.id} brief={brief} onPersist={(session) => updateBrief(brief.id, (current) => applyPlanningSession(current, session))} />;
}
function PlanningWorkspace({ brief, onPersist }: { brief: Brief; onPersist: (session: PlanningSession) => Promise<boolean> }) {
  const router = useRouter();
  const { workspace, createBrief, saveBrief, isSaving } = useWorkspace();
  const provider = useMemo(() => backendPlanProvider(workspace.id, brief.id), [workspace.id, brief.id]);
  const planner = usePlanningSession(brief, onPersist, provider);
  const [reviewedProposal, setReviewedProposal] = useState<typeof planner.proposal>(null);
  const reviewing = !!planner.proposal && reviewedProposal === planner.proposal;
  const [rightPane, setRightPane] = useState<"plan" | "templates">("plan");
  const [templateError, setTemplateError] = useState("");
  const [chatWidth, setChatWidth] = useState(43);
  function resizePanels(event: PointerEvent<HTMLDivElement>) {
    const bounds = event.currentTarget.parentElement?.getBoundingClientRect();
    if (!bounds) return;
    const minimum = Math.max(25, 280 / bounds.width * 100);
    const maximum = Math.min(65, (bounds.width - 330) / bounds.width * 100);
    setChatWidth(Math.max(minimum, Math.min(maximum, (event.clientX - bounds.left) / bounds.width * 100)));
  }
  async function startTemplate(template: Template) {
    const draft = createPlanDraft(template.request, template.category);
    if (!await createBrief({ ...draft, planning: undefined, templateName: template.name, questions: (template.questions ?? briefQuestions).map((question) => ({ ...question })), answers: { ...template.answers } })) {
      setTemplateError("Your template could not be saved. Please try again.");
      return;
    }
    router.push(`/dashboard/briefs/${encodeURIComponent(draft.id)}`);
  }
  const [mobilePane, setMobilePane] = useState<"details" | "chat">("chat");
  const { session } = planner;
  const ready = session.status === "ready" && !!session.plan;
  async function approveBrief() {
    if (await planner.approve()) router.replace(`/dashboard/briefs/${encodeURIComponent(brief.id)}`);
  }
  const editorBrief = { ...brief, questions: brief.questions ?? [...briefQuestions] };
  async function saveDocument(next: Brief) {
    if (planner.chatPending) return null;
    let document = next;
    let plan = session.plan;
    const manualEdits = new Set(session.manualEdits ?? []);
    if (session.plan) {
      const currentPlan = session.plan;
      const updateItems = (kind: "page" | "feature", items: typeof currentPlan.pages) => items.flatMap((item) => {
        const question = next.questions?.find((entry) => entry.id === `plan-${kind}-${item.id}`);
        const previousSection = brief.questions?.find((entry) => entry.id === question?.id)?.section;
        return !item.selected ? [item] : question ? [{ ...item, name: question.label, purpose: next.answers?.[question.id] ?? "", section: question.section !== previousSection ? question.section : item.section }] : [];
      });
      plan = { ...currentPlan, name: next.title, summary: next.answers?.overview ?? currentPlan.summary, pages: updateItems("page", currentPlan.pages), features: updateItems("feature", currentPlan.features), questions: currentPlan.questions.flatMap((item) => {
        const question = next.questions?.find((entry) => entry.id === `plan-question-${item.id}`);
        return question ? [{ ...item, question: question.label, answer: next.answers?.[question.id] ?? "" }] : [];
      }) };
      for (const field of ["name", "summary"] as const) if (plan[field] !== currentPlan[field]) manualEdits.add(field);
      for (const kind of ["pages", "features", "questions"] as const) {
        for (const item of currentPlan[kind]) {
          if (JSON.stringify(item) !== JSON.stringify(plan[kind].find((entry) => entry.id === item.id))) manualEdits.add(`${kind}:${item.id}`);
        }
      }
      document = { ...next, planning: { ...session, approvedAt: undefined, manualEdits: [...manualEdits], plan } };
    }
    const saved = await saveBrief(document);
    if (saved && plan) planner.edit(plan, false, [...manualEdits]);
    return saved;
  }
  const proposedSession = planner.proposal ? { ...session, plan: planner.proposal.plan, documentEdits: planner.proposal.edits, editBatchId: planner.proposal.editBatchId ?? "preview", proposalVersion: undefined } : null;
  const proposedBrief = proposedSession ? applyPlanningSession(brief, proposedSession) : null;
  return <div className={styles.workspace}>
    <header className={styles.toolbar}><div className={styles.toolbarIdentity}><Link href="/dashboard/briefs" className={styles.backLink}><Icon name="arrow" size={15} /><span>Briefs</span></Link><span className={styles.toolbarDivider} /><span className={styles.workspaceTitle} title={session.plan?.name || brief.title}>{session.plan?.name || brief.title}</span></div><div className={styles.toolbarActions}><BriefPeople brief={brief} label="People access" /><span className={styles.privateBadge}><Icon name="lock" size={13} />Private</span><span className={styles.saved}>{planner.saveError ? "Unsaved changes" : isSaving ? "Saving…" : "Saved"}</span></div></header>
    <div className={styles.mobileSwitcher} role="group" aria-label="Planning workspace view"><button type="button" aria-pressed={mobilePane === "details"} onClick={() => { setReviewedProposal(planner.proposal); setMobilePane("details"); }}><Icon name="table" size={15} />{planner.proposal ? "Review changes" : "Plan & templates"}</button><button type="button" aria-pressed={mobilePane === "chat"} onClick={() => setMobilePane("chat")}><Icon name="compose" size={15} />AI chat</button></div>
    {planner.saveError && <div className={styles.saveError} role="alert"><p>{planner.saveError}</p><button type="button" onClick={planner.retrySave}>Retry saving</button></div>}
    <div className={styles.panels} style={{ "--chat-width": `${chatWidth}%` } as CSSProperties}><div className={styles.chatPane} data-active={mobilePane === "chat"}><PlanChat messages={session.messages} ready={ready} busy={planner.chatPending || isSaving} error={planner.chatError} proposal={planner.proposal} onReview={() => { setReviewedProposal(planner.proposal); setMobilePane("details"); }} onDiscard={planner.discardProposal} onAddReply={(id) => { void planner.addReplyToBrief(id).then((revision) => { if (revision) { setReviewedProposal(revision); setMobilePane("details"); } }); }} onSend={(text) => { void planner.send(text); }} onRetry={planner.retryChat} onUpload={async (files) => {
      const question = { id: `chat-files-${crypto.randomUUID()}`, label: "Reference files", section: "References", hint: "", attachments: files };
      return !!await saveDocument({ ...brief, questions: [...(brief.questions ?? []), question] });
    }} /></div><div
      className={styles.panelDivider}
      role="separator"
      aria-label="Resize plan and templates section"
      aria-orientation="vertical"
      aria-valuemin={25}
      aria-valuemax={65}
      aria-valuenow={Math.round(chatWidth)}
      aria-valuetext={`Chat ${Math.round(chatWidth)} percent, plan and templates ${Math.round(100 - chatWidth)} percent`}
      tabIndex={0}
      title="Drag to resize. Double-click to reset."
      onPointerDown={(event) => { if (event.button !== 0) return; event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); resizePanels(event); }}
      onPointerMove={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) resizePanels(event); }}
      onPointerUp={(event) => { if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId); }}
      onDoubleClick={() => setChatWidth(43)}
      onKeyDown={(event) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
        event.preventDefault();
        const bounds = event.currentTarget.parentElement?.getBoundingClientRect();
        if (!bounds) return;
        const minimum = Math.max(25, 280 / bounds.width * 100);
        const maximum = Math.min(65, (bounds.width - 330) / bounds.width * 100);
        setChatWidth((current) => Math.max(minimum, Math.min(maximum, event.key === "Home" ? minimum : event.key === "End" ? maximum : current + (event.key === "ArrowRight" ? 2 : -2))));
      }}
    ><span /></div><section className={styles.detailsPane} data-active={mobilePane === "details"} aria-label="Plan and templates" data-reviewing={reviewing}><div className={styles.previewToolbar}><SegmentedControl label="Workspace view"><SegmentedControlItem active={rightPane === "plan"} onClick={() => setRightPane("plan")} label="Plan" icon="brief" /><SegmentedControlItem active={rightPane === "templates"} onClick={() => setRightPane("templates")} disabled={!!planner.proposal} label="Templates" icon="templates" /></SegmentedControl><Link href={`/dashboard/briefs/${encodeURIComponent(brief.id)}/preview`}><Icon name="globe" size={14} />Preview brief</Link></div>{planner.chatPending && <div className={styles.replyLoading}><div className={styles.replyLoadingCard}><LoadingScreen compact message="Updating your brief…" /><p aria-hidden="true">Updating your brief…</p></div></div>}{reviewing && planner.proposal && proposedBrief ? <section className={styles.changePreview} aria-label="Proposed chat changes"><header className={styles.previewHeading}><h2>Review proposed changes</h2></header><div className={styles.previewBody}><p>{planner.proposal.reply}</p><ChangeComparison before={brief} after={proposedBrief} /></div><div className={styles.previewActions}><Button disabled={planner.chatPending || isSaving} onClick={() => void planner.applyProposal()}>Apply changes</Button><Button variant="secondary" disabled={planner.chatPending || isSaving} onClick={planner.discardProposal}>Discard</Button></div></section> : <>{rightPane === "plan" && <div className={styles.reviewBar}><div><strong>{session.approvedAt ? "Approved brief" : session.plan?.stage === "clarifying" ? "Clarify your idea" : session.status === "generating" ? "Understanding your request" : "Review your draft"}</strong><p>{session.plan?.stage === "clarifying" ? "Answer in chat, or continue with explicit assumptions." : "Review the details and save your edits before approving."}</p></div>{session.status === "generating" || planner.chatPending ? <Button variant="secondary" shape="pill" onClick={planner.stop}>Cancel generation</Button> : ready && (session.plan?.stage === "clarifying" ? <Button shape="pill" disabled={isSaving || !!planner.proposal} onClick={() => { void planner.send("Generate the plan using reasonable, explicit assumptions for any unanswered questions."); }}>Generate plan</Button> : <Button shape="pill" disabled={isSaving || !!planner.proposal || !!session.approvedAt || !!planner.saveError} onClick={() => { void approveBrief(); }}>{session.approvedAt ? "Approved" : "Approve brief"}</Button>)}</div>}{session.plan?.assumptions?.length ? <div className={styles.assumptions}><strong>Assumptions to review</strong><ul>{session.plan.assumptions.map((item, index) => <li key={index}>{item}</li>)}</ul></div> : null}{rightPane === "templates" ? <div className={styles.templateLibrary}><span className={styles.documentKicker}>A LITTLE DIRECTION TO GET STARTED</span><h1>Make your next idea happen.</h1><p>Choose a template to start a new conversation.</p>{templateError && <p role="alert">{templateError}</p>}<TemplateLibrary templates={templates} onSelect={startTemplate} /></div> : <>{session.status === "generating" ? <PlanLoading /> : session.status === "error" ? <section className={styles.errorState} role="alert"><span className={styles.errorIcon}><Icon name="brief" size={24} /></span><h2>Let&apos;s try that again</h2><p>{session.error || "Your plan could not be prepared."}</p><div className={styles.preservedPrompt}><span>YOUR ORIGINAL IDEA</span><p>{brief.request}</p></div><Link href={`/dashboard/briefs/${encodeURIComponent(brief.id)}`}>Edit brief manually</Link><button type="button" className={styles.primaryAction} onClick={planner.retry}><Icon name="workflow" size={16} />Try again</button></section> : session.plan && <fieldset className={styles.documentEditor} disabled={planner.chatPending || !!planner.proposal || isSaving}><BriefDocument key={`${brief.id}-${brief.version ?? 0}`} brief={editorBrief} mode="edit" embedded onSave={saveDocument} /></fieldset>}

    </>}</>}</section></div>
  </div>;
}
