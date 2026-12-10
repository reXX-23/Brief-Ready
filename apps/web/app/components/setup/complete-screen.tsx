"use client";

import AuthShell from "../auth/auth-shell";
import AuthLogo from "../auth/auth-logo";
import { Button, LoginButton } from "../shared";
import { useSetup } from "./setup-state";
import styles from "./setup.module.css";

export default function CompleteScreen() {
  const { data } = useSetup();
  const complete = !!(data.name && data.dob && data.role && data.workspace);

  return (
    <AuthShell>
      <AuthLogo />
      <h1 id="auth-heading" className={styles.heading}>{complete ? "You’re ready to go." : "Let’s get you set up."}</h1>
      <p className={styles.description}>{complete ? "Your profile and workspace details are ready." : "A few details will make BriefReady your own."}</p>
      {complete && <dl className={styles.summary}><div><dt>Name</dt><dd>{data.name}</dd></div><div><dt>Role</dt><dd>{data.role}</dd></div><div><dt>Workspace</dt><dd>{data.workspace}</dd></div></dl>}
      <div className={styles.form}><LoginButton href={complete ? "/" : "/setup/name"}>{complete ? "Start a brief" : "Start setup"}</LoginButton></div>
      {complete && <Button variant="text" className={styles.back} href="/setup/workspace">Edit workspace</Button>}
    </AuthShell>
  );
}
