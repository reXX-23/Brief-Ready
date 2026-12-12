import type { ReactNode } from "react";
import AuthShell from "../auth/auth-shell";
import AuthLogo from "../auth/auth-logo";
import { Button } from "../shared";
import styles from "./setup.module.css";

type SetupStepProps = { title: string; backHref: string; children: ReactNode; busy?: boolean };

export default function SetupStep({ title, backHref, children, busy = false }: SetupStepProps) {
  return (
    <AuthShell>
      <AuthLogo />
      <h1 id="auth-heading" className={styles.heading}>{title}</h1>
      {children}
      {busy ? <Button variant="text" disabled className={styles.back}>Back</Button>
        : <Button variant="text" href={backHref} className={styles.back}>Back</Button>}
    </AuthShell>
  );
}
