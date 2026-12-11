import type { Brief } from "../types/workspace";
import { generateId } from "../utils/id";

export function createPlanDraft(prompt: string, category: string): Brief {
  const request = prompt.trim();
  return {
    id: generateId(),
    title: request.split("\n")[0]!.slice(0, 80) || "Untitled brief",
    request,
    category,
    createdAt: new Date().toISOString(),
    questions: [],
    answers: {},
    planning: {
      status: "generating",
      messages: [{ id: generateId(), role: "user", text: request }],
    },
  };
}
