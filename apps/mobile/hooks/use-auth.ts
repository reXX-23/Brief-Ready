import { useMutation } from '@tanstack/react-query';
import { Alert } from 'react-native';
import { authApi } from '@/lib/api/auth';
import { ApiError } from '@/lib/api/client';
import { authorizedRequest, clearSession, establishSession, signOut } from '@/lib/auth/session';
import { useAuthStore } from '@/store/auth-store';
import { queryClient } from '@/lib/query-client';
import { deleteWorkspaceCache } from '@/store/workspace-store';
import { useSetupStore } from '@/store/setup-store';
import { usePlanModal } from '@/store/plan-store';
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

export function useDeleteAccount() {
  return useMutation({
    retry: false,
    onSuccess: ({ localCleanupFailed }) => {
      if (localCleanupFailed)
        Alert.alert(
          'Account deleted',
          'Your account was deleted from the server, but some device data could not be cleared. Clear the app storage on this device.'
        );
    },
    mutationFn: async () => {
      const userId = useAuthStore.getState().session?.user.id;
      if (!userId) throw new ApiError(401, 'Please sign in again.');
      await authorizedRequest(authApi.deleteAccount);
      await queryClient.cancelQueries();
      // Backend deletion is complete. Always clear the session, even if device
      // storage fails, and report that local cleanup separately.
      const results = await Promise.allSettled([deleteWorkspaceCache(userId), clearSession()]);
      useSetupStore.getState().reset();
      usePlanModal.getState().close();
      queryClient.removeQueries();
      return { localCleanupFailed: results.some((result) => result.status === 'rejected') };
    },
  });
}

export async function validateCurrentUser(signal?: AbortSignal) {
  return authorizedRequest((token) => authApi.me(token, signal));
}

export function authErrorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}
