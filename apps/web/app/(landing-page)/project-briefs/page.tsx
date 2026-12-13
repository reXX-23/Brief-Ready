import type { Metadata } from "next";
import Navbar from "../../components/navbar";
import Footer from "../../components/footer";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Project briefs",
  description: "Learn what a project brief includes and how BriefReady helps turn a client request into a clear starting point.",
  alternates: { canonical: "/project-briefs" },
  robots: { index: true, follow: true },
};

const sections = [
  {
    title: "What is a project brief?",
    description: "A project brief is a shared reference for what you are making, why it matters, and what needs to happen next. It brings the essential details together so you and your client can agree on the work before it begins.",
  },
  {
    title: "Start with what you have",
    description: "You do not need a perfectly written request. Start with a client email, a few notes, or a rough idea. BriefReady helps organize that information into a starting brief you can review and refine.",
  },
  {
    title: "Define the goal and deliverables",
    description: "Explain the problem the project should solve, who it is for, and what a successful result looks like. List the pages, designs, features, or other deliverables you expect to produce. Be clear about what is included and what falls outside the scope.",
  },
  {
    title: "Confirm the details that matter",
    description: "Discuss the budget, target dates, content, references, and approval process. When information is missing, keep it as an open question. A starting brief should help you identify what needs an answer before you commit to the work.",
  },
  {
    title: "Review it together",
    description: "Share the starting brief with your client, check that it reflects their request, and update it as decisions are made. Keep the agreed goals, deliverables, and open questions together so everyone has the same reference throughout the project.",
  },
];

export default function ProjectBriefsPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <header className={styles.intro}>
          <h1>Project briefs</h1>
          <p>Give unclear requests a clear starting point.</p>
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