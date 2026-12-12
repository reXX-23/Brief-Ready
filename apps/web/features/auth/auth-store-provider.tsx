"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { useStore } from "zustand";
import { createAuthUiStore } from "./auth-store";

type AuthStore = ReturnType<typeof createAuthUiStore>;
const AuthStoreContext = createContext<AuthStore | null>(null);

export function AuthStoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createAuthUiStore);
  useEffect(() => { void store.persist.rehydrate(); }, [store]);
  return <AuthStoreContext.Provider value={store}>{children}</AuthStoreContext.Provider>;
}

export function useAuthUi<T>(selector: (state: ReturnType<AuthStore["getState"]>) => T) {
  const store = useContext(AuthStoreContext);
  if (!store) throw new Error("useAuthUi requires AuthStoreProvider");
  return useStore(store, selector);
}
