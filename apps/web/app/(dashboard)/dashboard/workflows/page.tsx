import type { Metadata } from "next";
import Link from "next/link";
import Icon from "../../../components/dashboard/icons";
import styles from "../../../components/dashboard/dashboard.module.css";

export const metadata: Metadata = { title: "Workflows - Coming soon | BriefReady" };

export default function WorkflowsPage() {
  return <section className={`${styles.library} ${styles.libraryPage}`} aria-labelledby="workflows-heading">
    <div className={styles.libraryTitle}><h1 id="workflows-heading">Workflows</h1><span>Coming soon</span></div>
    <div className={styles.workflowComingSoon}><span className={styles.workflowLock}><Icon name="lock" size={30} /></span><h2>A smoother way to work is on its way</h2><p>Workflows are coming soon. Keep creating and refining your project briefs in the meantime.</p><Link href="/dashboard/briefs">Back to briefs<Icon name="arrow" size={16} /></Link></div>
  </section>;
}
