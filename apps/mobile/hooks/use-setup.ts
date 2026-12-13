import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { SetupData } from '@repo/core';
import { useEffect, useRef } from 'react';
import { ApiError } from '@/lib/api/client';
import { setupApi } from '@/lib/api/setup';
import { useAuthStore } from '@/store/auth-store';
import { useSetupStore } from '@/store/setup-store';

export const setupQueryKey = (userId: string | undefined) => ['account', userId, 'setup'] as const;

export function useAccountSetup() {
  const userId = useAuthStore((state) => state.session?.user.id);
  return useQuery({
    queryKey: setupQueryKey(userId),
    queryFn: async ({ signal }) => {
      const profile = await setupApi.get(signal);
      if (profile.user_id !== userId)
        throw new ApiError(502, 'The server returned an unexpected account.');
      return profile;
    },
    enabled: !!userId,
    staleTime: 60_000,
    retry: (attempt, error) =>
      attempt < 1 && error instanceof ApiError && [0, 502, 503, 504].includes(error.status),
  });
}

function useSetupMutation(complete: boolean) {
  const userId = useAuthStore((state) => state.session?.user.id);
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ['account', userId, complete ? 'complete-setup' : 'save-setup'],
    scope: { id: `account-setup-${userId}` },
    retry: false,
    mutationFn: async (values: Partial<SetupData>) => {
      if (!userId || useAuthStore.getState().session?.user.id !== userId)
        throw new ApiError(401, 'Please sign in again.');
      const profile = complete
        ? await setupApi.complete(values as SetupData)
        : await setupApi.save(values);
      if (profile.user_id !== userId || useAuthStore.getState().session?.user.id !== userId)
        throw new ApiError(401, 'The signed-in account changed. Please try again.');
      return profile;
    },
    onMutate: () => queryClient.cancelQueries({ queryKey: setupQueryKey(userId), exact: true }),
    onSuccess: async (profile, submitted) => {
      if (useAuthStore.getState().session?.user.id !== userId) return;
      // Cancel a focus refetch that started while this save was in progress.
      await queryClient.cancelQueries({ queryKey: setupQueryKey(userId), exact: true });
      if (useAuthStore.getState().session?.user.id !== userId) return;
      useSetupStore.getState().saved(profile, submitted);
      queryClient.setQueryData(setupQueryKey(userId), (current: typeof profile | undefined) =>
        current && Date.parse(current.updated_at) > Date.parse(profile.updated_at)
          ? current
          : profile
      );
    },
  });
}

export function useSaveSetup() {
  return useSetupMutation(false);
}
export function useCompleteSetup() {
  return useSetupMutation(true);
}

export function useSetupStep(field: keyof SetupData) {
  const value = useSetupStore((state) => state.data[field]);
  const mutation = useSaveSetup();
  const submitting = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  return {
    value,
    pending: mutation.isPending,
    update: (next: string) => useSetupStore.getState().update(field, next),
    save: async () => {
      if (submitting.current) return false;
      submitting.current = true;
      try {
        await mutation.mutateAsync({ [field]: useSetupStore.getState().data[field].trim() });
        return mounted.current;
      } finally {
        submitting.current = false;
      }
    },
  };
}
