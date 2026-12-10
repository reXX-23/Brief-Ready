"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { SetupContext } from "./setup-state";
import type { SetupData } from "./setup-state";

export default function SetupProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<SetupData>({ name: "", dob: "", role: "", workspace: "" });

  function update(values: Partial<SetupData>) {
    setData((current) => ({ ...current, ...values }));
  }

  return <SetupContext.Provider value={{ data, update }}>{children}</SetupContext.Provider>;
}
