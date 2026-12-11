import type { Brief } from "../../../app/components/dashboard/workspace-types";

export function createPlanDraft(prompt: string, category: string): Brief {
  const request = prompt.trim();
  return { id: crypto.randomUUID(), title: request.split("\n")[0]!.slice(0, 80), request, category, createdAt: new Date().toISOString(), questions: [], answers: {}, planning: { status: "generating", messages: [{ id: crypto.randomUUID(), role: "user", text: request }] } };
}
