import { createContext, useContext } from "react";

export type SetupData = { name: string; dob: string; role: string; workspace: string };
export type SetupContextValue = { data: SetupData; update: (values: Partial<SetupData>) => void };

export const SetupContext = createContext<SetupContextValue | null>(null);

export function useSetup(): SetupContextValue {
  const context = useContext(SetupContext);
  if (!context) throw new Error("Setup screens must be rendered inside SetupProvider.");
  return context;
}
