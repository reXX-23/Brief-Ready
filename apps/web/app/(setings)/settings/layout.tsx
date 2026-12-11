import type { ReactNode } from "react";
import Dashboard from "../../components/dashboard/dashboard";

export default function SettingsLayout({ children }: { children: ReactNode }) {
  return <Dashboard>{children}</Dashboard>;
}
