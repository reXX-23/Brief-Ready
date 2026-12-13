import { create } from 'zustand';

export type PlanFeature =
  'plans' | 'templates' | 'files' | 'briefImages' | 'export' | 'prompts' | 'briefs';
export const usePlanModal = create<{
  feature: PlanFeature | null;
  show: (feature: PlanFeature) => void;
  close: () => void;
}>((set) => ({
  feature: null,
  show: (feature) => set({ feature }),
  close: () => set({ feature: null }),
}));
