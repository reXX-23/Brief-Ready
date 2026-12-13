"use client";

import {
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { AuthError, authApi } from "./api";
import { useAuthUi } from "./auth-store-provider";
import {
  authSessionMutationKey,
  authUserKey,
  discardAccountQueries,
  notifySessionChange,
} from "./session-cache";

export { authUserKey } from "./session-cache";

export function useAuthUser() {
  const changingSession =
    useIsMutating({ mutationKey: authSessionMutationKey }) > 0;
  return useQuery({
    queryKey: authUserKey,
    queryFn: ({ signal }) => authApi.me(signal),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
    enabled: !changingSession,
  });
}

export function useRequestCode() {
  const codeSent = useAuthUi((state) => state.codeSent);
  const deferRetry = useAuthUi((state) => state.deferRetry);
  return useMutation({
    mutationFn: authApi.requestCode,
    gcTime: 0,
    onSuccess: (data, input) => codeSent(input.email, data.testMode),
    onError: (error) => {
      if (error instanceof AuthError && error.status === 429)
        deferRetry(error.retryAfter || 60);
    },
  });
}

export function useCodeCooldown() {
  const availableAt = useAuthUi((state) => state.resendAvailableAt);
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return Math.max(0, Math.ceil((availableAt - now) / 1000));
}

export function useVerifyEmail() {
  const queryClient = useQueryClient();
  const clear = useAuthUi((state) => state.clear);
  return useMutation({
    mutationKey: authSessionMutationKey,
    mutationFn: authApi.verifyEmail,
    onMutate: () => queryClient.cancelQueries(),
    gcTime: 0,
    onSuccess: async ({ user }) => {
      await discardAccountQueries(queryClient);
      queryClient.setQueryData(authUserKey, user);
      clear();
      notifySessionChange();
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const clear = useAuthUi((state) => state.clear);
  async function finishLogout() {
    await queryClient.cancelQueries();
    clear();
    notifySessionChange();
    // A new document resets all account caches without racing AuthGate's redirect.
    window.location.replace("/welcome");
  }
  return useMutation({
    mutationKey: authSessionMutationKey,
    mutationFn: authApi.logout,
    onMutate: () => queryClient.cancelQueries(),
    gcTime: 0,
    onSuccess: () => finishLogout(),
  });
}

export function useDeleteAccount() {
  const client = useQueryClient();
  const clear = useAuthUi((state) => state.clear);
  return useMutation({
    mutationKey: authSessionMutationKey,
    mutationFn: authApi.deleteAccount,
    retry: false,
    gcTime: 0,
    onMutate: () => client.cancelQueries(),
    onSuccess: async () => {
      await client.cancelQueries();
      clear();
      notifySessionChange();
      window.location.replace("/welcome");
    },
  });
}
