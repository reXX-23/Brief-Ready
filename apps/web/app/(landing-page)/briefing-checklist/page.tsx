import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "../../components/navbar";
import Footer from "../../components/footer";
import styles from "../project-briefs/page.module.css";

export const metadata: Metadata = {
  title: "Briefing checklist",
  description: "Review your project brief before work begins. Confirm goals, audience, deliverables, budget, deadlines, responsibilities, and approvals.",
  alternates: { canonical: "/briefing-checklist" },
  robots: { index: true, follow: true },
};

const checklist = [
  {
    title: "1. Goals and audience",
    description: "Make sure everyone understands why the project exists and who it should help.",
    items: [
      "Describe the problem the project needs to solve.",
      "Identify the people who will use or see the finished work.",
      "Agree on what a successful outcome looks like and how it will be assessed.",
    ],
  },
  {
    title: "2. Scope and deliverables",
    description: "Turn the request into a specific list of outputs, with clear boundaries.",
    items: [
      "List the pages, features, designs, or campaign assets to be delivered.",
      "Confirm quantities, formats, platforms, and technical requirements.",
      "Record what is outside the scope and what can wait for a later phase.",
    ],
  },
  {
    title: "3. Budget and additional costs",
    description: "Check that the planned work fits the resources available.",
    items: [
      "Confirm the project budget or an agreed working range.",
      "Identify additional costs such as hosting, licenses, assets, or external services.",
      "Agree on how extra requests will be estimated before they are added to the project.",
    ],
  },
  {
    title: "4. Timeline and dependencies",
    description: "Build a schedule around the decisions and materials the work depends on.",
    items: [
      "Confirm the target delivery date and any fixed launch deadlines.",
      "Set milestones for drafts, feedback, revisions, and final review.",
      "Record dependencies and when content, access, and client feedback are needed.",
    ],
  },
  {
    title: "5. Content, references, and access",
    description: "Identify what the team needs before it can produce the work.",
    items: [
      "Name who provides copy, images, brand guidelines, and other source materials.",
      "Collect relevant references and explain what they should help communicate.",
      "Confirm who arranges access to required systems; keep passwords and secret keys out of the brief.",
    ],
  },
  {
    title: "6. Feedback, approvals, and handover",
    description: "Agree on how the work will be reviewed and who can approve it.",
    items: [
      "Identify the main contact, reviewers, and final decision-maker.",
      "Agree on feedback channels, response times, and revision expectations.",
      "Define the acceptance criteria, final files, documentation, and handover responsibilities.",
    ],
  },
  {
    title: "7. Open questions and final review",
    description: "Check the brief together before treating it as the agreed starting point.",
    items: [
      "Separate confirmed requirements from assumptions and unanswered questions.",
      "Assign someone to resolve each open question and agree on when an answer is needed.",
      "Review the latest version with the client or team and record any agreed changes.",
    ],
  },
];

export default function BriefingChecklistPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <header className={styles.intro}>
          <h1>Briefing checklist</h1>
          <p>Confirm the important details before the work begins.</p>
        </header>
        <section className={styles.section}>
          <h2>Use this checklist with your starting brief</h2>
          <p>Work through each area with your client or team. Add confirmed answers to the brief and keep missing information as an open question. Revisit the checklist when the scope changes so the brief stays useful throughout the project.</p>
        </section>
        {checklist.map((section) => (
          <section className={styles.section} key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.description}</p>
            <ul className={styles.instructions}>
              {section.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </section>
        ))}
        <section className={styles.section}>
          <h2>Ready to bring it together?</h2>
          <p>Follow the <Link href="/getting-started" className={styles.textLink}>getting started guide</Link> to create your first brief. If you need help filling in missing details, use the <Link href="/scope-questions" className={styles.textLink}>scope questions guide</Link> to prepare your next conversation.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
