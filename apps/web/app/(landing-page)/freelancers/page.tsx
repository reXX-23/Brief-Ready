import type { Metadata } from "next";
import AudiencePage from "../../components/audience-page";

export const metadata: Metadata = {
  title: "BriefReady for freelancers",
  description: "Turn client requests into clear freelance project briefs. Confirm deliverables, budget, and timing, and learn how to get started on the web or Android.",
  alternates: { canonical: "/freelancers" },
  robots: { index: true, follow: true },
};

const sections = [
  {
    title: "Turn a client message into a useful brief",
    description: "Freelance projects often begin with an email, a quick conversation, or a few scattered notes. Bring that request into BriefReady to create a starting brief. Review what the client wants, identify the missing details, and give the project a clearer direction before you quote or begin work.",
  },
  {
    title: "Agree on what you are delivering",
    description: "Define the work, the expected outputs, and what sits outside the project. Confirm the number of pages, designs, or features, along with revision expectations and handover requirements. A clear reference makes it easier to discuss additional requests when they arise.",
  },
  {
    title: "Ask the questions before you commit",
    description: "Check the budget, target date, and who supplies content or access. Find out who approves the work and how quickly they can give feedback. Keep unanswered questions in the brief until the client confirms them, then use those answers to plan your next steps.",
  },
  {
    title: "For example: a small business website",
    description: "A client asks for a simple website ready next month. Use the brief to confirm the page count, whether they need booking or payments, who writes the copy, and what launch actually requires. Those details help you discuss a realistic scope, price, and schedule.",
  },
];

export default function FreelancersPage() {
  return <AudiencePage title="BriefReady for freelancers" introduction="Start your next client project with clarity." sections={sections} androidDescription="Use BriefReady on Android to capture a client request while you are away from your desk. Bring your notes into a starting brief while the conversation is still fresh." />;
}
