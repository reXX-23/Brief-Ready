import { create } from 'zustand';
import type { SetupData } from '@repo/core';
import type { AccountSetup } from '@/lib/api/setup';
import { setupFields, setupProfileData, type SetupField } from '@/lib/setup';

type SetupState = {
  userId: string | null;
  data: SetupData;
  dirty: Partial<Record<SetupField, boolean>>;
  serverUpdatedAt: string | null;
  receive: (profile: AccountSetup) => void;
  update: (field: SetupField, value: string) => void;
  saved: (profile: AccountSetup, submitted: Partial<SetupData>) => void;
  reset: () => void;
};

const emptyData = (): SetupData => ({ name: '', dob: '', role: '', workspace: '' });
export const useSetupStore = create<SetupState>((set) => ({
  userId: null,
  data: emptyData(),
  dirty: {},
  serverUpdatedAt: null,
  receive: (profile) =>
    set((state) => {
      const incoming = setupProfileData(profile);
      if (state.userId !== profile.user_id)
        return {
          userId: profile.user_id,
          data: incoming,
          dirty: {},
          serverUpdatedAt: profile.updated_at,
        };
      if (
        state.serverUpdatedAt &&
        Date.parse(profile.updated_at) < Date.parse(state.serverUpdatedAt)
      )
        return state;
      const data = { ...state.data };
      for (const field of setupFields) if (!state.dirty[field]) data[field] = incoming[field];
      if (
        setupFields.every((field) => data[field] === state.data[field]) &&
        state.serverUpdatedAt === profile.updated_at
      )
        return state;
      return { data, serverUpdatedAt: profile.updated_at };
    }),
  update: (field, value) =>
    set((state) => ({
      data: { ...state.data, [field]: value },
      dirty: { ...state.dirty, [field]: true },
    })),
  saved: (profile, submitted) =>
    set((state) => {
      if (state.userId !== profile.user_id) return state;
      if (
        state.serverUpdatedAt &&
        Date.parse(profile.updated_at) < Date.parse(state.serverUpdatedAt)
      )
        return state;
      const data = { ...state.data };
      const dirty = { ...state.dirty };
      const incoming = setupProfileData(profile);
      for (const field of setupFields) {
        // A response must not replace text edited while the request was in flight.
        if (
          submitted[field] !== undefined &&
          state.data[field].trim() === submitted[field]?.trim()
        ) {
          delete dirty[field];
          data[field] = incoming[field];
        } else if (!dirty[field]) data[field] = incoming[field];
      }
      return { data, dirty, serverUpdatedAt: profile.updated_at };
    }),
  reset: () => set({ userId: null, data: emptyData(), dirty: {}, serverUpdatedAt: null }),
}));
