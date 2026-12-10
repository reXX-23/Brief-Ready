import type { Metadata } from "next";
import Dashboard from "../../components/dashboard/dashboard";

export const metadata: Metadata = { title: "Your briefs — BriefReady" };

export default function DashboardPage() {
  return <Dashboard />;
}
