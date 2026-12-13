import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "../../components/navbar";
import Footer from "../../components/footer";
import styles from "../project-briefs/page.module.css";

export const metadata: Metadata = {
  title: "Getting started",
  description: "Create your first BriefReady project brief. Set up your workspace, add a client request, review the details, and confirm the scope before work begins.",
  alternates: { canonical: "/getting-started" },
  robots: { index: true, follow: true },
};

export default function GettingStartedPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <header className={styles.intro}>
          <h1>Getting started</h1>
          <p>From a rough request to your first clear project brief.</p>
        </header>
        <section className={styles.section}>
          <h2>1. Set up your account and workspace</h2>
          <p><Link href="/welcome" className={styles.textLink}>Get started with BriefReady</Link> or <Link href="/login" className={styles.textLink}>sign in</Link> if you already have an account. Complete the profile and workspace steps when prompted. Your workspace is where you organize your project briefs.</p>
        </section>
        <section className={styles.section}>
          <h2>2. Add the request in your own words</h2>
          <p>Start with a client message, notes from a meeting, or an idea you want to explore. Include what you are making, who it is for, and any known requirements. You can also begin with the request box on the <Link href="/#client-request" className={styles.textLink}>home page</Link>; your request is kept in the current browser tab while you sign in.</p>
        </section>
        <section className={styles.section}>
          <h2>3. Choose the right kind of brief</h2>
          <p>Choose Website, App, Design, or Campaign when starting from the home page. Pick the type that best matches your project. You do not need every detail ready, but a clear description gives the starting brief more useful context.</p>
        </section>
        <section className={styles.section}>
          <h2>4. Review the starting brief</h2>
          <p>Read the goals, deliverables, and requirements carefully. Correct anything that does not match the request and keep assumptions separate from confirmed decisions. AI-generated suggestions need your review before you use them to plan or agree on work.</p>
        </section>
        <section className={styles.section}>
          <h2>5. Confirm the open questions</h2>
          <p>Discuss missing details with your client or team. Confirm the budget, timing, content, approval process, and what falls outside the scope. Use the <Link href="/scope-questions" className={styles.textLink}>scope questions guide</Link> to help prepare that conversation, then update the brief with the answers.</p>
        </section>
        <section className={styles.section}>
          <h2>6. Share the brief and keep it useful</h2>
          <p>Invite the people who need access and choose viewer or editor permissions as appropriate. Preview the brief before sharing, and keep it updated when decisions change. A useful brief stays a shared reference throughout the project.</p>
        </section>
        <section className={styles.section}>
          <h2>Know what your plan includes</h2>
          <p>Free includes 5 briefs, very limited AI usage, 1 starter template, manual and MCP editing, preview, and sharing. File access and export are unavailable on Free. Check the <Link href="/pricing" className={styles.textLink}>pricing page</Link> for the current comparison and upcoming plans.</p>
        </section>
        <section className={styles.section}>
          <h2>Get started on Android</h2>
          <p>Install the official BriefReady APK, open the app, and sign in or create an account. Complete the setup steps when prompted, then add a project request. You can also use the web version in your Android browser.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
