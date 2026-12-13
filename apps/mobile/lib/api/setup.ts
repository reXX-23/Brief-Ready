import type { SetupData } from '@repo/core';
import { apiRequest } from './client';
import { authorizedRequest } from '@/lib/auth/session';

export type AccountSetup = {
  user_id: string;
  name: string;
  dob: string | null;
  role: string | null;
  workspace: string | null;
  completed_at: string | null;
  updated_at: string;
};

export const setupApi = {
  get: (signal?: AbortSignal) =>
    authorizedRequest((token) => apiRequest<AccountSetup>('/setup', { token, signal })),
  complete: (body: SetupData) =>
    authorizedRequest((token) =>
      apiRequest<AccountSetup>('/setup/complete', { method: 'POST', body, token })
    ),
};
