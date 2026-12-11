"use client";

import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";
import { useStore } from "zustand";
import { createSetupStore } from "./store";
import type { SetupProfile } from "./types";

type SetupStore = ReturnType<typeof createSetupStore>;
const SetupStoreContext = createContext<SetupStore | null>(null);

export function SetupStoreProvider({ profile, children }: { profile: SetupProfile; children: ReactNode }) {
  const [store] = useState(() => createSetupStore(profile));
  return <SetupStoreContext.Provider value={store}>{children}</SetupStoreContext.Provider>;
}

export function useSetupStore<T>(selector: (state: ReturnType<SetupStore["getState"]>) => T) {
  const store = useContext(SetupStoreContext);
  if (!store) throw new Error("Setup screens require SetupStoreProvider.");
  return useStore(store, selector);
}
