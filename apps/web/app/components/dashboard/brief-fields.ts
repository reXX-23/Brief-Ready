import type { Brief, BriefQuestion } from "./workspace-store";

export const briefQuestions = [
  { id: "overview", section: "Project", label: "Project overview", hint: "Describe the project, product, or service." },
  { id: "goal", section: "Project", label: "Project goal", hint: "Describe the main goal and how success will be measured." },
  { id: "audience", section: "Audience", label: "Audience", hint: "Describe the people using the final work and what they need." },
  { id: "deliverables", section: "Scope", label: "Deliverables", hint: "List the pages, features, assets, or other deliverables." },
  { id: "constraints", section: "Scope", label: "Scope & requirements", hint: "Include exclusions, technical requirements, and dependencies." },
  { id: "references", section: "Direction", label: "References & direction", hint: "Add links, visual direction, brand guidelines, or examples." },
  { id: "timeline", section: "Planning", label: "Timeline", hint: "Add the target date, milestones, and any fixed deadlines." },
  { id: "budget", section: "Planning", label: "Budget & approvals", hint: "Include the budget range, decision maker, and review process." },
] as const;

export function getBriefQuestions(brief: Brief): readonly BriefQuestion[] {
  return brief.questions ?? briefQuestions;
}

export function answeredCount(brief: Brief) {
  return getBriefQuestions(brief).filter((question) => (brief.answers?.[question.id]?.trim() || question.attachments?.length)).length;
}

export function briefMarkdown(brief: Brief) {
  const sections = getBriefQuestions(brief).filter((question) => brief.answers?.[question.id]?.trim() || question.attachments?.length || question.links?.length).map((question) => {
    const properties = [question.priority, question.milestone, ...(question.links ?? [])].filter(Boolean).join("\n\n");
    const media = (question.attachments ?? []).map((file) => `${file.kind === "image" ? "!" : ""}[${file.name.replace(/[[\]]/g, "")}](${file.dataUrl})`).join("\n\n");
    return [`## ${question.label}`, brief.answers?.[question.id]?.trim(), properties, media].filter(Boolean).join("\n\n");
  });
  return [`# ${brief.title}`, `${brief.category} brief`, ...(!brief.planning && brief.request.trim() ? [`## Original request\n\n${brief.request}`] : []), ...sections].join("\n\n");
}

export function briefHref(brief: Brief) { return `/dashboard/briefs/${encodeURIComponent(brief.id)}${brief.planning && !brief.planning.approvedAt ? "/plan" : ""}`; }
