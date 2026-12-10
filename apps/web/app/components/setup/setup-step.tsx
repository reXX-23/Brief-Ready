import type { ReactNode } from "react";
import AuthShell from "../auth/auth-shell";
import AuthLogo from "../auth/auth-logo";
import { Button } from "../shared";
import styles from "./setup.module.css";

type SetupStepProps = { step: number; title: string; description: string; backHref: string; children: ReactNode };

export default function SetupStep({ step, title, description, backHref, children }: SetupStepProps) {
  return (
    <AuthShell>
      <AuthLogo />
      <ol className={styles.progress} aria-label="Account setup progress">
        {["Your name", "Date of birth", "Your role", "Workspace"].map((label, index) => (
          <li key={label} className={index < step ? styles.progressFilled : undefined} aria-current={index + 1 === step ? "step" : undefined}><span className={styles.srOnly}>{label}{index + 1 < step ? " completed" : ""}</span></li>
        ))}
      </ol>
      <p className={styles.stepCount}>Step {step} of 4</p>
      <h1 id="auth-heading" className={styles.heading}>{title}</h1>
      <p className={styles.description}>{description}</p>
      {children}
      <Button variant="text" href={backHref} className={styles.back}>Back</Button>
    </AuthShell>
  );
}
