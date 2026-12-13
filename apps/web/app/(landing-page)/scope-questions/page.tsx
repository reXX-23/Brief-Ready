import type { Metadata } from "next";
import Navbar from "../../components/navbar";
import Footer from "../../components/footer";
import styles from "../project-briefs/page.module.css";

export const metadata: Metadata = {
  title: "Scope questions",
  description: "Ask the right questions before a project begins. Confirm the goals, deliverables, budget, timing, and approvals with your client.",
  alternates: { canonical: "/scope-questions" },
  robots: { index: true, follow: true },
};

const sections = [
  {
    title: "Why ask scope questions?",
    description: "A request rarely includes every detail you need to begin. Scope questions help you uncover missing information, check assumptions, and agree on the work with your client. Keep unanswered questions visible until you have a clear decision.",
  },
  {
    title: "What should the project achieve?",
    description: "Ask what problem the client wants to solve, who the work is for, and how they will judge success. Understanding the goal helps you decide which requirements matter most and what can wait.",
  },
  {
    title: "What are the deliverables?",
    description: "Confirm the pages, features, designs, or other outputs the client expects. Ask about formats, quantities, and any technical requirements. Record what is included and what falls outside the agreed scope so both sides understand the boundaries.",
  },
  {
    title: "What is the budget?",
    description: "Ask for the available budget or a working range. Confirm whether it needs to cover additional costs such as hosting, assets, or third-party services. Use the answer to discuss priorities and what can realistically fit within the project.",
  },
  {
    title: "When does it need to be ready?",
    description: "Check the target launch date, important milestones, and whether any deadlines are fixed. Ask when the client can provide feedback and required materials. Make dependencies clear before agreeing on a delivery schedule.",
  },
  {
    title: "Who provides content and approvals?",
    description: "Identify who supplies copy, images, brand assets, and access to existing systems. Confirm who reviews the work, who makes the final decision, and how feedback will be collected. This helps prevent delays and conflicting instructions.",
  },
  {
    title: "What happens when the scope changes?",
    description: "Agree on how new requests will be reviewed. Discuss their effect on deliverables, cost, and timing before adding them to the work. Update the brief with confirmed decisions so everyone has the same reference.",
  },
];

export default function ScopeQuestionsPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <header className={styles.intro}>
          <h1>Scope questions</h1>
          <p>Confirm deliverables, budget and timing.</p>
        </header>
        {sections.map((section) => (
          <section className={styles.section} key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.description}</p>
          </section>
        ))}
      </main>
      <Footer />
    </div>
  );
}
