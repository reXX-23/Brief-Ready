import type { Brief, BriefQuestion } from "../../../app/components/dashboard/workspace-types";

export const pendingText = "To be confirmed";

export function clientQuestions(brief: Brief) {
  const seen = new Set<string>();
  return (brief.questions ?? []).filter((row) => row.status !== "confirmed")
    .map((row) => ({ id: row.id, text: row.clientQuestion || (row.section === "Questions" && !brief.answers?.[row.id]?.trim() ? row.label : ""), priority: row.questionPriority ?? 2 }))
    .filter((item) => {
      const key = item.text.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key); return true;
    }).sort((a, b) => a.priority - b.priority).slice(0, 6);
}

export function checklistText(brief: Brief) {
  return (brief.questions ?? []).filter((row) => row.isDeliverable).map((row) =>
    `- [${row.completed && row.status === "confirmed" ? "x" : " "}] ${row.label}${row.status === "confirmed" ? "" : ` — ${pendingText}`}`,
  ).join("\n");
}

export function reviewEdit(previous: BriefQuestion | undefined, next: BriefQuestion, oldAnswer: string, nextAnswer: string, explicitConfirmation = false): BriefQuestion {
  const scopeChanged = !!previous && (previous.label !== next.label || oldAnswer !== nextAnswer);
  const confirming = next.status === "confirmed" && (explicitConfirmation || previous?.status !== "confirmed");
  if (confirming) return { ...next, confirmedByUser: true, completed: scopeChanged ? false : next.completed };
  if (scopeChanged) return { ...next, status: "unclear", statusLabel: undefined, confirmedByUser: false, completed: false, clientQuestion: next.clientQuestion || `Please confirm this requirement: ${next.label}?` };
  return next.status !== "confirmed" ? { ...next, completed: false, confirmedByUser: false } : next;
}

export function syncReviewPlan(brief: Brief): Brief {
  const session = brief.planning, plan = session?.plan;
  if (!session || !plan?.requirements?.length) return brief;
  const manual = new Set(session.manualEdits ?? []);
  const requirements = plan.requirements.flatMap((item) => {
    const row = brief.questions?.find((q) => q.id === `plan-requirement-${item.id}`);
    if (!row) { manual.add(`requirements:${item.id}`); return []; }
    const next = { ...item, label: row.label, detail: brief.answers?.[row.id] ?? "To be confirmed", status: row.status === "confirmed" || row.status === "missing" ? row.status : "unclear" as const, quote: row.sourceQuote ?? item.quote, source: row.evidenceSource ?? item.source, question: row.clientQuestion ?? item.question, priority: row.questionPriority ?? item.priority };
    if (JSON.stringify(next) !== JSON.stringify(item)) manual.add(`requirements:${item.id}`);
    return [next];
  });
  return { ...brief, planning: { ...session, approvedAt: undefined, manualEdits: [...manual], plan: { ...plan, requirements } } };
}
