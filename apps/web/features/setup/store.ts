import { createStore } from "zustand/vanilla";
import { profileDraft } from "./types";
import type { SetupData, SetupProfile } from "./types";

export function createSetupStore(profile: SetupProfile) {
  return createStore<{
    data: SetupData;
    completedOnEntry: boolean;
    update: (values: Partial<SetupData>) => void;
  }>((set) => ({
    data: profileDraft(profile),
    completedOnEntry: !!profile.completed_at,
    update: (values) => set((state) => ({ data: { ...state.data, ...values } })),
  }));
}
