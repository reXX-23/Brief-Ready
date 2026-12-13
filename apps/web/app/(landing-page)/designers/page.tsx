import type { Metadata } from "next";
import AudiencePage from "../../components/audience-page";

export const metadata: Metadata = {
  title: "BriefReady for designers",
  description: "Build a clearer design brief before the first concept. Align on audience, creative direction, deliverables, and approvals, with web and Android access.",
  alternates: { canonical: "/designers" },
  robots: { index: true, follow: true },
};

const sections = [
  {
    title: "Understand the problem before the first concept",
    description: "A request to make something look better leaves a lot open to interpretation. Use BriefReady to organize the request into a starting brief, then confirm the purpose, audience, and result the design needs to support. Give your creative decisions a shared foundation.",
  },
  {
    title: "Give creative direction a clear meaning",
    description: "Discuss the brand personality, visual references, accessibility needs, and existing guidelines. Ask what the client likes about a reference and what they want to avoid. Turn broad words such as modern or premium into specific expectations you can review together.",
  },
  {
    title: "Define the outputs and review process",
    description: "Confirm the screens, layouts, assets, sizes, and file formats you will deliver. Identify who provides copy and images, who gives feedback, and who approves the final direction. Agree on review stages and revision expectations before the design work begins.",
  },
  {
    title: "For example: a brand identity refresh",
    description: "A client wants a fresh identity but plans to keep their existing logo. Clarify whether the work includes typography, color, social templates, or a brand guide. Record which brand elements must stay, the audience they want to reach, and the materials needed for the launch.",
  },
];

export default function DesignersPage() {
  return <AudiencePage title="BriefReady for designers" introduction="Align on direction before the first design." sections={sections} androidDescription="Use the Android app to capture notes from a creative discussion or add a design request after a client meeting. Keep the audience, references, and deliverables in the brief instead of relying on memory." />;
}
