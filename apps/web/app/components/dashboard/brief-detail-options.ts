import type { BriefQuestion } from "./workspace-store";
import type { BriefStatusOption } from "./workspace-types";

export const detailCategories = ["Project", "Audience", "Scope", "Direction", "Planning", "Custom"];
export const detailColors = [
  { value: "neutral", label: "Silver" },
  { value: "green", label: "Green" },
  { value: "blue", label: "Blue" },
  { value: "amber", label: "Amber" },
  { value: "purple", label: "Purple" },
] as const;
export const detailStatuses = [
  { value: "draft", label: "Draft", tone: "neutral" },
  { value: "in-progress", label: "In progress", tone: "blue" },
  { value: "ready", label: "Ready", tone: "green" },
] as const;

export function detailTone(question: BriefQuestion) {
  return question.tone ?? (question.section === "Scope" ? "purple" : question.section === "Planning" ? "amber" : question.section === "Audience" ? "green" : "blue");
}

export function detailStatus(question: BriefQuestion, answer: string) {
  const value = question.status ?? ((answer.trim() || question.attachments?.length) ? "in-progress" : "draft");
  const option = detailStatuses.find((status) => status.value === value) ?? detailStatuses[0];
  return { ...option, label: question.statusLabel?.trim() || option.label };
}

export function getStatusOptions(questions: readonly BriefQuestion[], saved?: BriefStatusOption[]): BriefStatusOption[] {
  const options = saved?.length ? [...saved] : detailStatuses.map((option) => ({ label: option.label as string, status: option.value }));
  for (const question of questions) {
    const label = question.statusLabel?.trim();
    if (label && !options.some((option) => option.label === label)) options.push({ label, status: question.status ?? "draft" });
  }
  return options;
}
