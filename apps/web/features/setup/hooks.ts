"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AuthError } from "../auth/api";
import { authUserKey, useAuthUser } from "../auth/hooks";
import { setupApi } from "./api";
import type { SetupProfile } from "./types";

export const setupProfileKey = (userId: string) => ["setup", "profile", userId] as const;

export function useSetupProfile() {
  const { data: user } = useAuthUser();
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: setupProfileKey(user?.id || ""),
    queryFn: async ({ signal }) => {
      try {
        return await setupApi.get(signal);
      } catch (error) {
        if (error instanceof AuthError && error.status === 401) {
          queryClient.setQueryData(authUserKey, null);
        }
        throw error;
      }
    },
    enabled: !!user,
    staleTime: 30_000,
    retry: false,
  });
}

function useSetupCache() {
  const queryClient = useQueryClient();
  const { data: user } = useAuthUser();
  return {
    success(profile: SetupProfile) {
      queryClient.setQueryData(setupProfileKey(profile.user_id), profile);
    },
    error(error: Error) {
      if (error instanceof AuthError && error.status === 401) {
        if (user) queryClient.removeQueries({ queryKey: setupProfileKey(user.id) });
        queryClient.setQueryData(authUserKey, null);
      }
    },
  };
}

export function useSaveSetupStep() {
  const cache = useSetupCache();
  return useMutation({ mutationFn: setupApi.save, retry: false,
    onSuccess: cache.success, onError: cache.error });
}

export function useCompleteSetup() {
  const cache = useSetupCache();
  return useMutation({ mutationFn: setupApi.complete, retry: false,
    onSuccess: cache.success, onError: cache.error });
}
