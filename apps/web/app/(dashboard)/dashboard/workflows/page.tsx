import type { Metadata } from "next";
import Link from "next/link";
import Icon from "../../../components/dashboard/icons";
import type { IconName } from "../../../components/dashboard/icons";
import styles from "../../../components/dashboard/dashboard.module.css";

export const metadata: Metadata = { title: "Workflows | BriefReady" };

const steps: { title: string; description: string; href: string; icon: IconName; action: string }[] = [
  { title: "Gather your context", description: "Keep client requests, reference material, and project notes together.", href: "/dashboard/sources", icon: "attachment", action: "Explore sources" },
  { title: "Find your starting point", description: "Choose a template to structure the questions that matter for your project.", href: "/dashboard/templates", icon: "templates", action: "Browse templates" },
  { title: "Bring it into a brief", description: "Review your project details, refine the scope, and export your brief.", href: "/dashboard/briefs", icon: "brief", action: "View briefs" },
];

export default function WorkflowsPage() {
  return <section className={`${styles.library} ${styles.libraryPage}`} aria-labelledby="workflows-heading">
    <div className={styles.libraryTitle}><h1 id="workflows-heading">Workflows</h1></div>
    <p className={styles.libraryDescription}>A clear path from client request to project brief.</p>
    <div className={styles.workflowSteps}>{steps.map((step, index) => <Link href={step.href} key={step.href} className={styles.workflowStep}>
      <span className={styles.workflowStepTop}><span className={styles.cardIcon}><Icon name={step.icon} size={23} /></span><span className={styles.workflowStepNumber}>Step {index + 1}</span></span>
      <h2>{step.title}</h2><p>{step.description}</p>
      <span className={styles.workflowStepAction}>{step.action}<Icon name="arrow" size={17} /></span>
    </Link>)}</div>
  </section>;
}
