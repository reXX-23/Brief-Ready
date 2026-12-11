import type { Brief, BriefQuestion } from "../../../app/components/dashboard/workspace-types";
import type { PlanningSession } from "../types";
import { applyBriefEdits } from "./brief-edits";

export function applyPlanningSession(brief: Brief, session: PlanningSession): Brief {
  const freshEdits = !!session.editBatchId && session.editBatchId !== brief.planning?.appliedEditBatchId;
  const edits = freshEdits ? session.documentEdits ?? [] : [];
  const hidden = new Set(brief.planning?.hiddenDetailIds ?? []);
  if (freshEdits) {
    for (const page of session.plan?.pages ?? []) {
      if (!brief.planning?.plan?.pages.some((previous) => previous.id === page.id)) hidden.delete(`plan-page-${page.id}`);
    }
  }
  for (const edit of edits) {
    if (edit.action === "remove_all_pages") {
      for (const question of brief.questions ?? []) {
        if (question.id.startsWith("plan-page-") || question.section.toLowerCase() === "pages") hidden.add(question.id);
      }
    }
    if (edit.action === "remove_detail" && edit.targetId) hidden.add(edit.targetId);
    if (edit.action === "add_detail" && edit.targetId) hidden.delete(edit.targetId);
  }
  const planning = { ...session, hiddenDetailIds: [...hidden], appliedEditBatchId: session.editBatchId ?? brief.planning?.appliedEditBatchId };
  const updated = { ...brief, planning, updatedAt: new Date().toISOString() };
  if (!session.plan) return updated;
  const plan = session.plan;
  const existing = brief.questions ?? [];
  const questions: BriefQuestion[] = existing.filter((question) => !question.id.startsWith("plan-") && question.id !== "overview");
  const answers = Object.fromEntries(Object.entries(brief.answers ?? {}).filter(([id]) => !id.startsWith("plan-") && id !== "overview"));
  const add = (id: string, section: string, label: string, answer: string) => {
    if (hidden.has(id)) return;
    const previous = existing.find((question) => question.id === id);
    questions.push({ ...previous, id, section: previous?.section ?? section, label: id === "overview" ? previous?.label ?? label : label, hint: previous?.hint ?? "" }); answers[id] = answer;
  };
  add("overview", "Project", "Application summary", plan.summary);
  plan.pages.filter((entry) => entry.selected).forEach((entry) => add(`plan-page-${entry.id}`, "Pages", entry.name, entry.purpose));
  plan.features.filter((entry) => entry.selected).forEach((entry) => add(`plan-feature-${entry.id}`, "Features", entry.name, entry.purpose));
  plan.questions.forEach((entry) => add(`plan-question-${entry.id}`, "Questions", entry.question, entry.answer));
  return applyBriefEdits({ ...updated, title: plan.name || brief.title, questions, answers }, edits);
}
