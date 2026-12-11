import type { Brief, BriefQuestion } from "../../../app/components/dashboard/workspace-types";
import type { BriefEdit } from "../types";

export function applyBriefEdits(brief: Brief, edits: BriefEdit[]): Brief {
  let next = { ...brief, questions: [...(brief.questions ?? [])], answers: { ...brief.answers } };
  const update = (id: string | null, patch: Partial<BriefQuestion>) => {
    next.questions = next.questions.map((question) => question.id === id ? { ...question, ...patch } : question);
  };
  for (const edit of edits) {
    const { action, targetId: id, value } = edit;
    switch (action) {
      case "set_brief_title": next = { ...next, title: value }; break;
      case "set_brief_request": next = { ...next, request: value }; break;
      case "set_brief_category": next = { ...next, category: value }; break;
      case "add_detail":
        if (id && !next.questions.some((question) => question.id === id)) next.questions.push({ id, label: value, section: "Project", hint: "" });
        break;
      case "set_detail_name": update(id, { label: value }); break;
      case "set_detail_section": update(id, { section: value }); break;
      case "set_detail_notes": if (id) next.answers[id] = value; break;
      case "set_category_label": update(id, { pillLabel: value }); break;
      case "set_status_label": update(id, { statusLabel: value }); break;
      case "set_detail_tone": update(id, { tone: value as BriefQuestion["tone"] }); break;
      case "set_detail_status": update(id, { status: value as BriefQuestion["status"] }); break;
      case "remove_detail": next.questions = next.questions.filter((question) => question.id !== id); if (id) delete next.answers[id]; break;
      case "remove_all_pages": {
        const removed = next.questions.filter((question) => question.id.startsWith("plan-page-") || question.section.toLowerCase() === "pages");
        const ids = new Set(removed.map((question) => question.id));
        next.questions = next.questions.filter((question) => !ids.has(question.id));
        for (const removedId of ids) delete next.answers[removedId];
        break;
      }
      case "rename_section": next.questions = next.questions.map((question) => question.section === id ? { ...question, section: value, pillLabel: !question.pillLabel || question.pillLabel === id ? value.slice(0, 40) : question.pillLabel } : question); break;
      case "rename_file": next.questions = next.questions.map((question) => ({ ...question, attachments: question.attachments?.map((file) => file.id === id ? { ...file, name: value } : file) })); break;
    }
  }
  return next;
}
