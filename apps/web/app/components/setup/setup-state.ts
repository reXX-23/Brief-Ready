"use client";

import { useSetupStore } from "../../../features/setup/store-provider";
export type { SetupData } from "../../../features/setup/types";

export function useSetup() {
  return {
    data: useSetupStore((state) => state.data),
    update: useSetupStore((state) => state.update),
  };
}
