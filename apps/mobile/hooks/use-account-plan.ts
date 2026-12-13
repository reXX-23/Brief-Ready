import { useQuery } from '@tanstack/react-query';
import { plansApi, type AccountPlan } from '@/lib/api/plans';
import { useAuthStore } from '@/store/auth-store';
import { usePlanModal, type PlanFeature } from '@/store/plan-store';

export const accountPlanKey = (userId?: string) => ['account-plan', userId] as const;
export function shouldShowPlanIntro(
  completedAt: string | null | undefined,
  account: AccountPlan | undefined,
  userId?: string,
  dismissedUser?: string
) {
  return !!userId && !!completedAt && account?.introSeen === false && dismissedUser !== userId;
}
export function planAllows(
  account: AccountPlan | undefined,
  feature: Exclude<PlanFeature, 'plans'>,
  templateName?: string
) {
  if (!account) return false;
  if (feature === 'templates')
    return account.plan !== 'free' || templateName === account.freeTemplate;
  if (feature === 'briefs')
    return account.briefLimit === null || (account.briefsRemaining ?? 0) > 0;
  if (feature === 'prompts') return account.plan !== 'free' || account.promptsRemaining > 0;
  return account[feature] === true;
}
export function useAccountPlan() {
  const userId = useAuthStore((state) => state.session?.user.id);
  const query = useQuery({
    queryKey: accountPlanKey(userId),
    queryFn: ({ signal }) => plansApi.get(signal),
    enabled: !!userId,
    staleTime: 15_000,
  });
  return {
    ...query,
    allow: (feature: Exclude<PlanFeature, 'plans'>, templateName?: string) => {
      const allowed = planAllows(query.data, feature, templateName);
      if (!allowed) usePlanModal.getState().show(feature);
      return allowed;
    },
  };
}
