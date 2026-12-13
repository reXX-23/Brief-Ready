import { AuthError } from "../auth/api";
import { reportPlanError, type PlanFeature } from "./store";

export type AccountPlan = {
  plan: "free" | "premium" | "pro" | "team";
  promptLimit: number; promptsUsed: number; promptsRemaining: number;
  bonusAvailable: boolean; bonusClaimed: boolean; introSeen: boolean;
  files: boolean; briefImages: boolean; preview: boolean; export: boolean; freeTemplate: string;
  briefLimit: number | null; briefsUsed: number; briefsRemaining: number | null;
};

async function request<T>(path = "", method = "GET"): Promise<T> {
  const response = await fetch(`/api/auth/plans${path}`, {
    method, credentials: "same-origin", cache: "no-store", signal: AbortSignal.timeout(20_000),
    ...(method === "POST" ? { headers: { "Content-Type": "application/json" }, body: "{}" } : {}),
  });
  const data = await response.json();
  if (!response.ok) {
    reportPlanError(data);
    throw new AuthError(response.status, data.message || "Your plan could not be loaded. Please retry.");
  }
  return data;
}

export const plansApi = {
  get: () => request<AccountPlan>(),
  intro: () => request<AccountPlan>("/intro", "POST"),
  bonus: () => request<AccountPlan>("/bonus", "POST"),
  require: (feature: Exclude<PlanFeature, "prompts" | "briefs">) => request<{ allowed: true }>(`/features/${feature}`, "POST"),
};
