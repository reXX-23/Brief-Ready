import { detailStatus } from "./brief-detail-options";
import type { BriefQuestion } from "./workspace-types";

export function searchBriefDetails(questions: BriefQuestion[], answers: Record<string, string>, query: string) {
  const terms = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return questions;
  return questions.filter((question) => {
    const text = [question.label, answers[question.id], question.hint, question.section, question.pillLabel,
      detailStatus(question, answers[question.id] ?? "").label, question.priority, question.milestone,
      ...(question.attachments ?? []).map((file) => file.name), ...(question.pills ?? []).map((pill) => pill.label),
    ].filter(Boolean).join(" ").toLocaleLowerCase();
    return terms.every((term) => text.includes(term));
  });
}
