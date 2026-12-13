import { useMutation } from '@tanstack/react-query';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { authorizedRequest, establishSession, signOut } from '@/lib/auth/session';
import { useAuthStore } from '@/store/auth-store';
export { useAccountSetup, useCompleteSetup } from './use-setup';

export function useRequestEmailCode() {
  return useMutation({
    mutationFn: authApi.requestCode,
    onSuccess: (result, email) => useAuthStore.getState().codeSent(email, result.test_mode),
    onError: (error, email) => {
      if (error instanceof ApiError && error.status === 429)
        useAuthStore.getState().codeSent(email, false, error.retryAfter || 60);
    },
  });
}

export function useVerifyEmailCode() {
  return useMutation({
    mutationFn: async ({ email, token }: { email: string; token: string }) => {
      const session = await authApi.verifyEmail(email, token);
      await establishSession(session);
    },
  });
}

export function useSignOut() {
  return useMutation({ mutationFn: signOut });
}

export async function validateCurrentUser(signal?: AbortSignal) {
  return authorizedRequest((token) => authApi.me(token, signal));
}

export function authErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}
