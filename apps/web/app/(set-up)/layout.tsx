import type { Metadata } from "next";
import type { ReactNode } from "react";
import SetupProvider from "../components/setup/setup-provider";

export const metadata: Metadata = { title: "Set up your account — BriefReady" };

export default function SetupLayout({ children }: { children: ReactNode }) {
  return <SetupProvider>{children}</SetupProvider>;
}
