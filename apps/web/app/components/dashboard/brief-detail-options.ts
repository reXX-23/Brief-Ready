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
  { value: "unclear", label: "Unclear", tone: "amber" },
  { value: "confirmed", label: "Confirmed", tone: "green" },
  { value: "missing", label: "Missing", tone: "neutral" },
  { value: "draft", label: "Draft", tone: "neutral" },
  { value: "in-progress", label: "In progress", tone: "blue" },
  { value: "ready", label: "Ready", tone: "green" },
] as const;

export function detailTone(question: BriefQuestion) {
  return question.tone ?? (question.section === "Scope" ? "purple" : question.section === "Planning" ? "amber" : question.section === "Audience" ? "green" : "blue");
}

export function detailStatus(question: BriefQuestion, _answer: string) {
  const value = question.status ?? "unclear";
  const option = detailStatuses.find((status) => status.value === value) ?? detailStatuses[0];
  return { ...option, label: question.statusLabel?.trim() || option.label };
}

export function getStatusOptions(questions: readonly BriefQuestion[], saved?: BriefStatusOption[]): BriefStatusOption[] {
  const options = saved?.length ? [...saved] : detailStatuses.map((option) => ({ label: option.label as string, status: option.value }));
  // Requirement statuses remain available in briefs with older saved option lists.
  for (const option of detailStatuses.filter((item) => isRequirementStatus(item.value))) {
    if (!options.some((item) => item.label === option.label)) options.push({ label: option.label, status: option.value });
  }
  for (const question of questions) {
    const label = question.statusLabel?.trim();
    if (label && !options.some((option) => option.label === label)) options.push({ label, status: question.status ?? "unclear" });
  }
  return options;
}

export function isRequirementStatus(value: string) {
  return ["confirmed", "unclear", "missing"].includes(value);
}
