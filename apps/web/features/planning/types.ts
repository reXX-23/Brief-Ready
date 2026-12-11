export type PlanItem = { id: string; name: string; purpose: string; selected: boolean };
export type Clarification = { id: string; question: string; answer: string };
export type ApplicationPlan = { name: string; summary: string; pages: PlanItem[]; features: PlanItem[]; questions: Clarification[]; assumptions?: string[]; stage?: "clarifying" | "draft" };
export type PlanMessage = { id: string; role: "user" | "assistant"; text: string };
export type BriefEdit = { action: "set_brief_title" | "set_brief_request" | "set_brief_category" | "add_detail" | "set_detail_name" | "set_detail_notes" | "set_detail_section" | "set_category_label" | "set_status_label" | "set_detail_tone" | "set_detail_status" | "remove_detail" | "remove_all_pages" | "rename_section" | "rename_file"; targetId: string | null; value: string };
export type PlanningSession = { status: "generating" | "ready" | "error"; plan?: ApplicationPlan; messages: PlanMessage[]; error?: string; approvedAt?: string; model?: string; manualEdits?: string[]; documentEdits?: BriefEdit[]; editBatchId?: string; appliedEditBatchId?: string; hiddenDetailIds?: string[] };
export type PlanRequest = { prompt: string; category: string };
export type PlanRevision = { plan: ApplicationPlan; reply: string; changed: boolean; model?: string; edits?: BriefEdit[]; editBatchId?: string };
export interface PlanProvider {
  generate(request: PlanRequest, signal: AbortSignal): Promise<PlanRevision>;
  revise(plan: ApplicationPlan, instruction: string, signal: AbortSignal): Promise<PlanRevision>;
  cancel?(): Promise<void>;
  resume?(signal: AbortSignal, onPending?: () => void): Promise<PlanRevision | null>;
}
