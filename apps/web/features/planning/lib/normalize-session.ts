import type { ApplicationPlan, PlanningSession, PlanItem, PlanMessage, Clarification } from "../types";
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === "object" && !Array.isArray(value);
function items(value: unknown): PlanItem[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.filter((entry) => object(entry) && typeof entry.id === "string" && typeof entry.name === "string" && typeof entry.purpose === "string").slice(0, 30).flatMap((entry) => {
    if (seen.has(entry.id)) return []; seen.add(entry.id);
    return [{ id: entry.id.slice(0, 100), name: entry.name.slice(0, 120), purpose: entry.purpose.slice(0, 2000), selected: entry.selected !== false }];
  });
}
export function normalizePlanningSession(value: unknown): PlanningSession | undefined {
  if (!object(value) || !["generating", "ready", "error"].includes(String(value.status))) return undefined;
  let plan: ApplicationPlan | undefined;
  if (object(value.plan) && typeof value.plan.name === "string" && typeof value.plan.summary === "string") {
    const questions: Clarification[] = Array.isArray(value.plan.questions) ? value.plan.questions.filter((entry) => object(entry) && typeof entry.id === "string" && typeof entry.question === "string" && typeof entry.answer === "string").slice(0, 10).map((entry) => ({ id: entry.id.slice(0, 100), question: entry.question.slice(0, 400), answer: entry.answer.slice(0, 4000) })) : [];
    plan = { name: value.plan.name.slice(0, 120), summary: value.plan.summary.slice(0, 4000), pages: items(value.plan.pages), features: items(value.plan.features), questions,
      stage: value.plan.stage === "clarifying" ? "clarifying" : "draft", assumptions: Array.isArray(value.plan.assumptions) ? value.plan.assumptions.filter((item): item is string => typeof item === "string").slice(0, 15).map((item) => item.slice(0, 1000)) : [] };
  }
  const messages: PlanMessage[] = Array.isArray(value.messages) ? value.messages.filter((entry) => object(entry) && typeof entry.id === "string" && ["user", "assistant"].includes(String(entry.role)) && typeof entry.text === "string").slice(-60).map((entry) => ({ id: entry.id.slice(0, 100), role: entry.role as PlanMessage["role"], text: entry.text.slice(0, 10_000) })) : [];
  return { status: value.status === "ready" && !plan ? "error" : value.status as PlanningSession["status"], plan, messages, editBatchId: typeof value.editBatchId === "string" ? value.editBatchId : undefined, appliedEditBatchId: typeof value.appliedEditBatchId === "string" ? value.appliedEditBatchId : undefined, hiddenDetailIds: Array.isArray(value.hiddenDetailIds) ? value.hiddenDetailIds.filter((id): id is string => typeof id === "string").slice(0, 200) : [], manualEdits: Array.isArray(value.manualEdits) ? value.manualEdits.filter((item): item is string => typeof item === "string").slice(0, 100) : [], model: typeof value.model === "string" ? value.model.slice(0, 100) : undefined, approvedAt: typeof value.approvedAt === "string" ? value.approvedAt.slice(0, 40) : undefined, error: typeof value.error === "string" ? value.error.slice(0, 500) : value.status === "ready" && !plan ? "This saved plan could not be read. Your original request is preserved; try preparing it again." : undefined };
}
