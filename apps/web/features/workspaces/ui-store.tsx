"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { createStore } from "zustand/vanilla";
import { useAuthUser } from "../auth/hooks";

function createWorkspaceUiStore() {
  return createStore<{
    activeId: string | null; ready: boolean; collapsed: boolean; error: string;
    select: (id: string | null) => void; setCollapsed: (value: boolean) => void;
    setError: (message: string) => void; initialize: (id: string | null) => void;
  }>((set) => ({
    activeId: null, ready: false, collapsed: false, error: "",
    select: (activeId) => set({ activeId, error: "" }),
    setCollapsed: (collapsed) => set({ collapsed }),
    setError: (error) => set({ error }),
    initialize: (activeId) => set({ activeId, ready: true }),
  }));
}
type UiStore = ReturnType<typeof createWorkspaceUiStore>;
const Context = createContext<UiStore | null>(null);
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function WorkspaceUiProvider({ children }: { children: ReactNode }) {
  const { data: user } = useAuthUser();
  return <ScopedProvider key={user?.id ?? "anonymous"}>{children}</ScopedProvider>;
}

function ScopedProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createWorkspaceUiStore);
  useEffect(() => {
    function restore() {
      const id = new URL(window.location.href).searchParams.get("workspace");
      store.getState().initialize(id && uuid.test(id) ? id : null);
    }
    restore();
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [store]);
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useWorkspaceUi<T>(selector: (state: ReturnType<UiStore["getState"]>) => T) {
  const store = useContext(Context);
  if (!store) throw new Error("WorkspaceUiProvider is required");
  return useStore(store, selector);
}
