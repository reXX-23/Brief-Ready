import type { Metadata } from "next";
import Navbar from "../../components/navbar";
import Footer from "../../components/footer";
import styles from "../project-briefs/page.module.css";

// Keep this draft out of search results until the operator supplies its policy terms.
export const metadata: Metadata = {
  title: "Privacy policy",
  description: "How BriefReady handles account information, project content, sharing, AI processing, and session storage.",
  alternates: { canonical: "/privacy-policy" },
  robots: { index: false, follow: true },
};

const sections = [
  {
    title: "Information you provide",
    description: "BriefReady handles the information you submit when creating and using an account. This includes your email address, profile details such as your name, date of birth and role, workspace information, project requests, briefs, comments, and any supported files you choose to upload.",
  },
  {
    title: "How information is used",
    description: "Account and profile information supports sign-in, account setup, and workspace access. Project content is used to save and display your briefs, support editing and preview, and provide the planning features you request. Plan and usage information is used to apply the limits of your account.",
  },
  {
    title: "Project content and AI processing",
    description: "When you use AI planning, relevant brief text, instructions, and supported attachment content may be sent to the AI providers configured for the service. Only submit information you are authorized to share with those services. Review generated content before relying on it or sharing it with others.",
  },
  {
    title: "Workspace sharing and connected tools",
    description: "People you invite may access workspace or brief information according to their permissions. Viewer and editor access allow different actions. If you authorize a connected tool through MCP, that tool can access information within its authorized scope. Check the content and permissions before sharing or connecting a tool.",
  },
  {
    title: "Cookies and local storage",
    description: "The web app uses session cookies to support authentication. These cookies are HTTP-only, and production sessions use secure cookies. When you begin a request on the home page, the app uses session storage in the current browser tab to preserve that request and its brief type while you sign in.",
  },
  {
    title: "Services that support BriefReady",
    description: "BriefReady relies on authentication, database, file storage, hosting, and AI services to provide its features. Those services process the information needed for their role. The applicable provider list, processing locations, and provider retention terms must be confirmed for the deployed service before this policy is finalized.",
  },
  {
    title: "Storage, retention, and your choices",
    description: "Briefs and source information are stored with your workspace. Use the available editing and sharing controls to manage project content and access. This draft does not yet specify retention periods, backup deletion schedules, or the process for account deletion and privacy requests; those terms require confirmation from the service operator.",
  },
  {
    title: "Privacy contact and policy updates",
    description: "The service operator name, privacy contact address, effective date, and request procedure are pending confirmation. They will need to be added to the final policy, together with any further information required for the locations where BriefReady is offered.",
  },
];

export default function PrivacyPolicyPage() {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <header className={styles.intro}>
          <h1>Privacy policy</h1>
          <p>Draft for review. Operator contact details and retention terms are pending confirmation.</p>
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
