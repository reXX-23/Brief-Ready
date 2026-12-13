import { create } from "zustand";

export type PlanFeature = "prompts" | "files" | "briefImages" | "preview" | "export" | "templates" | "briefs";
export const usePlanDialog = create<{
  open: boolean; feature: PlanFeature | null; reason: string; revision: number;
  show: (feature?: PlanFeature | null, reason?: string) => void;
  close: () => void; refresh: () => void;
}>((set) => ({
  open: false, feature: null, reason: "", revision: 0,
  show: (feature = null, reason = "") => set({ open: true, feature, reason }),
  close: () => set({ open: false, feature: null, reason: "" }),
  refresh: () => set((state) => ({ revision: state.revision + 1 })),
}));

export function reportPlanError(value: unknown) {
  if (!value || typeof value !== "object" || !("code" in value) || value.code !== "plan_required") return;
  const data = value as { feature?: string; message?: string };
  if (["prompts", "files", "briefImages", "preview", "export", "templates", "briefs"].includes(data.feature ?? "")) {
    usePlanDialog.getState().show(data.feature as PlanFeature, data.message);
    usePlanDialog.getState().refresh();
    return true;
  }
}
