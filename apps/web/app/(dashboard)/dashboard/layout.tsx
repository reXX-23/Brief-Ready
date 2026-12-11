import type { ReactNode } from "react";
import Dashboard from "../../components/dashboard/dashboard";
import AuthGate from "../../../features/auth/auth-gate";
import { WorkspaceGate } from "../../../features/workspaces/workspace-gate";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AuthGate><WorkspaceGate><Dashboard>{children}</Dashboard></WorkspaceGate></AuthGate>;
}
