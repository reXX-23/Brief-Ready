import Link from "next/link";
import Navbar from "./navbar";
import Footer from "./footer";
import styles from "../(landing-page)/project-briefs/page.module.css";

type AudiencePageProps = {
  title: string;
  introduction: string;
  sections: readonly { title: string; description: string }[];
  androidDescription: string;
};

export default function AudiencePage({ title, introduction, sections, androidDescription }: AudiencePageProps) {
  return (
    <div className={styles.page}>
      <a className={styles.skipLink} href="#main-content">Skip to content</a>
      <Navbar />
      <main id="main-content" className={styles.content} tabIndex={-1}>
        <header className={styles.intro}>
          <h1>{title}</h1>
          <p>{introduction}</p>
        </header>
        {sections.map((section) => (
          <section className={styles.section} key={section.title}>
            <h2>{section.title}</h2>
            <p>{section.description}</p>
          </section>
        ))}
        <section className={styles.section}>
          <h2>Get started on the web</h2>
          <p><Link href="/welcome" className={styles.textLink}>Get started with BriefReady</Link> or <Link href="/login" className={styles.textLink}>sign in to your account</Link>. Add your project request, review the starting brief, and use the open questions to confirm the details with your client or team.</p>
        </section>
        <section className={styles.section}>
          <h2>Access BriefReady through the Android APK</h2>
          <p>{androidDescription}</p>
          <ol className={styles.instructions}>
            <li>Download the official BriefReady APK to your Android phone.</li>
            <li>Open the downloaded APK and follow the Android installation prompts.</li>
            <li>Launch BriefReady, sign in or create an account, and complete your profile and workspace setup when prompted.</li>
            <li>Add a project request to start a brief, then review the details and questions in the app.</li>
          </ol>
          <p>You can also access the web version from your phone browser.</p>
        </section>
        <section className={styles.section}>
          <h2>A clearer starting point for every project</h2>
          <p>Learn what belongs in a <Link href="/project-briefs" className={styles.textLink}>project brief</Link> and which <Link href="/scope-questions" className={styles.textLink}>scope questions</Link> to ask before the work begins.</p>
        </section>
      </main>
      <Footer />
    </div>
  );
}
