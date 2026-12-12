import type { ReactNode } from "react";
import Dashboard from "../../components/dashboard/dashboard";
import AuthGate from "../../../features/auth/auth-gate";
import { WorkspaceGate } from "../../../features/workspaces/workspace-gate";
import AccountAccess from "../../../features/setup/account-access";

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return <AuthGate><AccountAccess><WorkspaceGate><Dashboard>{children}</Dashboard></WorkspaceGate></AccountAccess></AuthGate>;
}
