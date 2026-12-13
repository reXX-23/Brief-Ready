import { useMutation, useQuery } from '@tanstack/react-query';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { setupApi } from '@/lib/api/setup';
import { authorizedRequest, establishSession, signOut } from '@/lib/auth/session';
import { queryClient } from '@/lib/query-client';
import { useAuthStore } from '@/store/auth-store';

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

export function useAccountSetup() {
  const userId = useAuthStore((state) => state.session?.user.id);
  return useQuery({
    queryKey: ['account', userId, 'setup'],
    queryFn: async ({ signal }) => {
      const profile = await setupApi.get(signal);
      if (profile.user_id !== userId)
        throw new ApiError(502, 'The server returned an unexpected account.');
      return profile;
    },
    enabled: !!userId,
  });
}

export function useCompleteSetup() {
  return useMutation({
    mutationFn: setupApi.complete,
    onSuccess: (profile) => {
      if (useAuthStore.getState().session?.user.id === profile.user_id)
        queryClient.setQueryData(['account', profile.user_id, 'setup'], profile);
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
