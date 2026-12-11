import type { PlanningSession } from "../types/planning";
import type { Brief, BriefQuestion } from "../types/workspace";

export function applyPlanningSession(brief: Brief, session: PlanningSession): Brief {
  const updated = { ...brief, planning: session, updatedAt: new Date().toISOString() };
  if (!session.plan) return updated;
  const plan = session.plan;
  const existing = brief.questions ?? [];
  const questions: BriefQuestion[] = existing.filter(
    (question) => !question.id.startsWith("plan-") && question.id !== "overview"
  );
  const answers = Object.fromEntries(
    Object.entries(brief.answers ?? {}).filter(([id]) => !id.startsWith("plan-") && id !== "overview")
  );
  const add = (id: string, section: string, label: string, answer: string) => {
    questions.push({ ...existing.find((question) => question.id === id), id, section, label, hint: "" });
    answers[id] = answer;
  };
  add("overview", "Project", "Application summary", plan.summary);
  plan.pages.filter((entry) => entry.selected).forEach((entry) => add(`plan-page-${entry.id}`, "Pages", entry.name, entry.purpose));
  plan.features.filter((entry) => entry.selected).forEach((entry) => add(`plan-feature-${entry.id}`, "Features", entry.name, entry.purpose));
  plan.questions.forEach((entry) => add(`plan-question-${entry.id}`, "Questions", entry.question, entry.answer));
  return { ...updated, title: plan.name || brief.title, questions, answers };
}
