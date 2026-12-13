import type { Metadata } from "next";
import Link from "next/link";
import Navbar from "../../components/navbar";
import Footer from "../../components/footer";
import { mcpServerUrl } from "../../../lib/installation";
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
          <p>Turn an idea into a clear project brief, review the details, and share it with the person doing the work. BriefReady organizes the requirements; your freelancer builds the website or app.</p>
        </header>
        <section className={styles.section}>
          <h2>1. Set up your account and workspace</h2>
          <p><Link href="/welcome" className={styles.textLink}>Get started with BriefReady</Link> or <Link href="/login" className={styles.textLink}>sign in</Link> if you already have an account. Complete the profile and workspace steps when prompted. Your workspace is where you organize your project briefs.</p>
        </section>
        <section className={styles.section}>
          <h2>2. Connect ChatGPT or Claude</h2>
          <p>Open your AI client’s custom MCP connection settings and add BriefReady using <a href={mcpServerUrl} className={styles.textLink}>{mcpServerUrl}</a>. Choose OAuth authentication, sign in to BriefReady, and review the permissions before authorizing. Enable BriefReady in a new conversation. Custom connections depend on your AI account and workspace permissions; see the <Link href="/installation" className={styles.textLink}>installation guide</Link> for setup help.</p>
        </section>
        <section className={styles.section}>
          <h2>3. Describe the project and add references</h2>
          <p>Start with a client message, meeting notes, or an idea. Include the audience, pages or features, design direction, and any confirmed budget or deadline. If you have a reference image, attach it in your ChatGPT or Claude conversation and explain what you want to take from it. An image does not confirm business details such as an address, menu prices, or opening hours.</p>
          <p>Try this prompt: “Use BriefReady to prepare an editable website brief for Daily Ritual, a coffee shop in Bangalore. Include the menu, our story, opening hours, location, and an Order Now button. Use cream and espresso colors. Ask how ordering should work, mark missing business details as To be provided, and let me review the draft before saving.”</p>
        </section>
        <section className={styles.section}>
          <h2>4. Review the starting brief</h2>
          <p>Ask the AI to organize the brief into tables for goals, pages, features, design, content, responsibilities, timeline, and open questions. Review the editable panel, correct the notes, and set priorities and statuses where useful. Keep suggestions separate from confirmed decisions. If your client cannot show the interactive panel, review the draft as text and explicitly approve it before asking the AI to save.</p>
        </section>
        <section className={styles.section}>
          <h2>5. Confirm the details and save</h2>
          <p>Confirm the budget, timing, content, approval process, and what falls outside the scope. Use the <Link href="/scope-questions" className={styles.textLink}>scope questions guide</Link> to prepare that conversation. In the chat editor, click Save to BriefReady and wait for the saved confirmation. Later edits need Save changes. Use Open editor or View preview to review the saved brief on the website.</p>
        </section>
        <section className={styles.section}>
          <h2>6. Share with your freelancer</h2>
          <p>Open the saved brief on the website and select Share brief. Create an invitation link or code with Viewer access for review or Editor access for collaboration. The freelancer signs in and accepts the invitation. Invitations are single use and expire after the duration you choose; invite each person separately.</p>
          <p>A preview link does not grant access. Share it after the freelancer has accepted an invitation. Ask them to review the scope, flag missing details, and confirm the estimate and delivery schedule before starting work.</p>
        </section>
        <section className={styles.section}>
          <h2>Keep the brief up to date</h2>
          <p>Ask your connected AI to open an existing brief for editing, review the proposed changes, and save them. You can also edit manually on the website or start from an available template. The website’s AI planner has its own prompt allowance; review proposed changes before applying them, then use Approve brief after checking the draft.</p>
        </section>
        <section className={styles.section}>
          <h2>Know what your plan includes</h2>
          <p>Free includes 5 briefs, very limited AI usage, 1 starter template, manual and MCP editing, preview, and sharing. File access and export are unavailable on Free. Check the <Link href="/pricing" className={styles.textLink}>pricing page</Link> for the current comparison and upcoming plans.</p>
        </section>
        <section className={styles.section}>
          <h2>Get started on Android</h2>
          <p>You can use BriefReady in your Android browser. Check the <Link href="/installation" className={styles.textLink}>installation page</Link> for APK availability. When the official download is available, install it, sign in, and complete the setup steps when prompted.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
