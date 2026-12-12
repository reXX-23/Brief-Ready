import type { Metadata } from "next";
import type { ReactNode } from "react";
import SetupProvider from "../components/setup/setup-provider";
import AuthGate from "../../features/auth/auth-gate";

export const metadata: Metadata = { title: "Set up your account — BriefReady" };

export default function SetupLayout({ children }: { children: ReactNode }) {
  return <AuthGate><SetupProvider>{children}</SetupProvider></AuthGate>;
}
