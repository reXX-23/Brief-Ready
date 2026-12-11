import type { ReactNode } from "react";
import Dashboard from "../../components/dashboard/dashboard";
import AuthGate from "../../../features/auth/auth-gate";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <AuthGate><Dashboard>{children}</Dashboard></AuthGate>;
}
