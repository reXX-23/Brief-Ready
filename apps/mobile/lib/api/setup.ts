import type { SetupData } from '@repo/core';
import { apiRequest, ApiError } from './client';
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

function parseSetup(value: AccountSetup): AccountSetup {
  if (
    !value ||
    typeof value.user_id !== 'string' ||
    !value.user_id ||
    typeof value.name !== 'string' ||
    typeof value.updated_at !== 'string' ||
    !['dob', 'role', 'workspace', 'completed_at'].every(
      (field) =>
        value[field as keyof AccountSetup] === null ||
        typeof value[field as keyof AccountSetup] === 'string'
    )
  ) {
    throw new ApiError(502, 'The server returned an invalid account profile.');
  }
  return value;
}

async function setupRequest(
  path: string,
  method: 'GET' | 'PATCH' | 'POST',
  body?: Partial<SetupData>,
  signal?: AbortSignal
) {
  const result = await authorizedRequest((token) =>
    apiRequest<AccountSetup>(path, { method, token, body, signal })
  );
  return parseSetup(result);
}

export const setupApi = {
  get: (signal?: AbortSignal) => setupRequest('/setup', 'GET', undefined, signal),
  save: (body: Partial<SetupData>) => setupRequest('/setup', 'PATCH', body),
  complete: (body: SetupData) => setupRequest('/setup/complete', 'POST', body),
};
