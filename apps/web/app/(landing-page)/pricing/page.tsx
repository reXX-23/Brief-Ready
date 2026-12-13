import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "../../components/navbar";
import Footer from "../../components/footer";
import PlanCards from "../../../features/plans/plan-cards";
import styles from "./page.module.css";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Start with BriefReady Free. Compare included features and explore the upcoming Premium, Pro, and Team plans.",
  alternates: { canonical: "/pricing" },
  robots: { index: true, follow: true },
};

export default function PricingPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <header className={styles.intro}>
          <h1>A clearer start.<br />A plan to match.</h1>
          <p>Start with Free and turn your next request into a project brief.<br />Explore what is coming with Premium, Pro, and Team.</p>
        </header>
        <section aria-labelledby="plans-heading">
          <h2 id="plans-heading" className={styles.sectionTitle}>Compare the plans</h2>
          <PlanCards freePlanHref="/welcome" />
          <p className={styles.planNote}>Free is available now. Paid plans and their planned features are coming soon and cannot be purchased yet.</p>
        </section>
        <section className={styles.questions} aria-labelledby="pricing-questions">
          <h2 id="pricing-questions">A few things to know</h2>
          <div>
            <article><h3>What can I do on Free?</h3><p>Create up to 5 briefs across your account, use 1 starter template, edit manually or through MCP, preview briefs, and share with viewer or editor access. AI usage is very limited, at approximately 2–3 prompts.</p></article>
            <article><h3>Are paid plans available?</h3><p>Premium, Pro, and Team are coming soon. Their listed features are planned. Premium pricing will be announced at launch.</p></article>
            <article><h3>Does Free include files and export?</h3><p>File access and export are unavailable on Free. You can still edit, preview, and share your briefs. File access and export are planned for paid plans.</p></article>
            <article><h3>Already have an account?</h3><p><Link href="/login">Sign in to BriefReady</Link> to open your workspace. You can view your current plan and usage from the Plans option in your workspace menu.</p></article>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
