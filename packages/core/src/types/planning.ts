export type PlanItem = { id: string; name: string; purpose: string; selected: boolean };
export type Clarification = { id: string; question: string; answer: string };
export type ApplicationPlan = {
  name: string;
  summary: string;
  pages: PlanItem[];
  features: PlanItem[];
  questions: Clarification[];
};
export type PlanMessage = { id: string; role: "user" | "assistant"; text: string };
export type PlanningSession = {
  status: "generating" | "ready" | "error";
  plan?: ApplicationPlan;
  messages: PlanMessage[];
  error?: string;
};
export type PlanRequest = { prompt: string; category: string };
export type PlanRevision = { plan: ApplicationPlan; reply: string; changed: boolean };
export interface PlanProvider {
  generate(request: PlanRequest, signal: AbortSignal): Promise<ApplicationPlan>;
  revise(plan: ApplicationPlan, instruction: string, signal: AbortSignal): Promise<PlanRevision>;
}
