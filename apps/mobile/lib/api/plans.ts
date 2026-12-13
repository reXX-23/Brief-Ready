import { apiRequest } from './client';
import { authorizedRequest } from '@/lib/auth/session';

export type AccountPlan = {
  plan: 'free' | 'premium' | 'pro' | 'team';
  promptLimit: number;
  promptsUsed: number;
  promptsRemaining: number;
  bonusAvailable: boolean;
  bonusClaimed: boolean;
  introSeen: boolean;
  files: boolean;
  briefImages?: boolean;
  preview: boolean;
  export: boolean;
  freeTemplate: string;
  briefLimit: number | null;
  briefsUsed: number;
  briefsRemaining: number | null;
};
export const plansApi = {
  get: (signal?: AbortSignal) =>
    authorizedRequest((token) => apiRequest<AccountPlan>('/plans', { token, signal })),
  intro: () =>
    authorizedRequest((token) =>
      apiRequest<AccountPlan>('/plans/intro', { method: 'POST', token, body: {} })
    ),
};
