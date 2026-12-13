import Link from "next/link";
import styles from "./release-announcement.module.css";

export default function ReleaseAnnouncement() {
  return (
    <section className={styles.announcement} aria-label="Latest releases">
      <div className={styles.bar}>
        <div className={styles.message}>
          <p><strong>New from BriefReady.</strong> Connect to our MCP server or get started on Android.</p>
          <Link href="/installation" className={styles.learnMore}>
            Learn more
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14m-5-5 5 5-5 5" /></svg>
          </Link>
        </div>
      </div>
    </section>
  );
}
