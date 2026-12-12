"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCompleteSetup } from "../../../features/setup/hooks";
import { useSetup } from "./setup-state";
import PlanCards from "../../../features/plans/plan-cards";
import styles from "./plan-screen.module.css";

export default function PlanScreen() {
  const { data } = useSetup();
  const complete = useCompleteSetup();
  const router = useRouter();
  return <main className={styles.screen}>
    <header className={styles.topbar}><Link href="/setup/workspace" aria-label="Back to workspace">← Workspace</Link><span>BriefReady</span><span>Last step</span></header>
    <section className={styles.content} aria-labelledby="plan-heading">
      <p className={styles.eyebrow}>A little structure. A lot of possibilities.</p>
      <h1 id="plan-heading">Pick a plan.<br />Make room for your ideas.</h1>
      <p className={styles.description}>Your workspace is ready. Start with Free and turn your next idea into a clear brief.</p>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (complete.isPending) return;
        complete.mutate(data, { onSuccess: () => router.replace("/dashboard?welcome=1") });
      }} aria-busy={complete.isPending}>
        <fieldset className={styles.options} disabled={complete.isPending}><legend className={styles.srOnly}>Choose your account plan</legend><PlanCards selectable busy={complete.isPending} /></fieldset>
        <div className={styles.continue}>
          <div><strong>Free, selected for you</strong><p>5 briefs · 2 AI prompts · No payment details needed</p></div>
          <button type="submit" aria-busy={complete.isPending} disabled={complete.isPending}>{complete.isPending ? "Creating your account…" : "Continue with Free"}<span aria-hidden="true">→</span></button>
          <p className={styles.caption}>Create my account and open my workspace</p>
          {complete.error && <p className={styles.error} role="alert">{complete.error.message} Your selection is saved here. Please try again.</p>}
        </div>
      </form>
      <p className={styles.footer}>Premium, Pro, and Team are coming soon. You can explore their planned features above.</p>
    </section>
  </main>;
}
