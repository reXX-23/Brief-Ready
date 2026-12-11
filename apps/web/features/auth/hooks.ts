"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AuthError, authApi } from "./api";
import { useAuthUi } from "./auth-store-provider";

export const authUserKey = ["auth", "user"] as const;

export function useAuthUser() {
  return useQuery({
    queryKey: authUserKey,
    queryFn: ({ signal }) => authApi.me(signal),
    staleTime: 30_000,
    refetchInterval: 60_000,
    retry: false,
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
      if (error instanceof AuthError && error.status === 429) deferRetry(error.retryAfter || 60);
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
    mutationFn: authApi.verifyEmail,
    gcTime: 0,
    onSuccess: async ({ user }) => {
      await queryClient.cancelQueries({ queryKey: authUserKey });
      queryClient.setQueryData(authUserKey, user);
      clear();
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  const clear = useAuthUi((state) => state.clear);
  const setNotice = useAuthUi((state) => state.setNotice);
  const router = useRouter();
  async function finishLogout(notice?: string) {
    await queryClient.cancelQueries();
    queryClient.clear();
    queryClient.setQueryData(authUserKey, null);
    clear();
    if (notice) setNotice(notice);
    router.replace("/welcome");
    router.refresh();
  }
  return useMutation({
    mutationFn: authApi.logout,
    gcTime: 0,
    onSuccess: () => finishLogout(),
    onError: (error) => {
      // A network failure may mean the server never received the cookie-clearing request.
      if (error instanceof AuthError && error.status >= 500) {
        return finishLogout("Signed out on this device. We could not revoke the server session.");
      }
    },
  });
}
