"use client";

import { useQuery } from "@tanstack/react-query";
import { useAuthUser } from "../auth/hooks";
import { plansApi } from "./api";
import { usePlanDialog, type PlanFeature } from "./store";

export const accountPlanKey = (user: string) => ["account-plan", user] as const;
export function useAccountPlan() {
  const { data: user } = useAuthUser();
  const query = useQuery({ queryKey: accountPlanKey(user?.id ?? ""), enabled: !!user,
    queryFn: plansApi.get, retry: false, staleTime: 15_000, refetchOnWindowFocus: true });
  function allow(feature: PlanFeature, template?: string) {
    const account = query.data;
    const allowed = account && (feature === "briefs"
      ? account.briefLimit === null || (account.briefsRemaining ?? 0) > 0
      : account.plan !== "free" || (feature === "prompts"
        ? account.promptsRemaining > 0 : feature === "templates" ? template === account.freeTemplate : account[feature]));
    if (!allowed) usePlanDialog.getState().show(feature, query.error?.message);
    return !!allowed;
  }
  return { ...query, allow };
}
