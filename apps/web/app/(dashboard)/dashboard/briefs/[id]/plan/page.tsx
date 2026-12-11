import type { Metadata } from "next";
import PlanningPage from "../../../../../../features/planning/planning-page";

export const metadata: Metadata = { title: "Application plan | BriefReady" };
export default async function ApplicationPlanRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <PlanningPage briefId={id} />;
}
