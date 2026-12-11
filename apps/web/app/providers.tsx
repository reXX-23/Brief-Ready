"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useState } from "react";
import type { ReactNode } from "react";
import { AuthStoreProvider } from "../features/auth/auth-store-provider";
import { WorkspaceUiProvider } from "../features/workspaces/ui-store";

export default function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: {
      queries: { staleTime: 30_000, retry: 1 },
      mutations: { retry: false },
    },
  }));
  return (
    <QueryClientProvider client={queryClient}>
      <AuthStoreProvider><WorkspaceUiProvider>{children}</WorkspaceUiProvider></AuthStoreProvider>
    </QueryClientProvider>
  );
}
