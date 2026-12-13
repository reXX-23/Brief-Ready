import type { Metadata } from "next";
import AudiencePage from "../../components/audience-page";

export const metadata: Metadata = {
  title: "BriefReady for development teams",
  description: "Clarify requirements before building. Define user flows, integrations, dependencies, and delivery expectations, and access BriefReady on the web or Android.",
  alternates: { canonical: "/development-teams" },
  robots: { index: true, follow: true },
};

const sections = [
  {
    title: "Turn a feature idea into a clearer starting point",
    description: "Development requests often describe a solution without explaining the problem. Add the request to BriefReady, review the starting brief, and confirm who the feature serves, what they need to do, and what a successful outcome means before the team estimates the work.",
  },
  {
    title: "Clarify behavior, boundaries, and dependencies",
    description: "Discuss the main user flows, roles, permissions, and important error states. Confirm the systems involved, any required integrations, and who provides technical access. Separate confirmed requirements from assumptions and questions that still need investigation.",
  },
  {
    title: "Agree on what ready to deliver means",
    description: "Define the expected outputs and acceptance criteria with the people reviewing the work. Check target platforms, performance expectations, deployment responsibilities, and delivery dates. Use the agreed brief as a reference when breaking the work into tasks in your planning tools.",
  },
  {
    title: "For example: an appointment booking feature",
    description: "A request to add booking could include availability, time zones, payments, cancellations, and notifications. Confirm which flows belong in the first release, which systems already exist, and how the team will verify that each flow works. Keep unresolved decisions visible before implementation starts.",
  },
];

export default function DevelopmentTeamsPage() {
  return <AudiencePage title="BriefReady for development teams" introduction="Understand the requirements before building." sections={sections} androidDescription="Use BriefReady on Android to capture a stakeholder request or record the context from a planning discussion away from your workstation. Review the resulting brief and confirm technical questions with the team before turning requirements into implementation tasks." />;
}
