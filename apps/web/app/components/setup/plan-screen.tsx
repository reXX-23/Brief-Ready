"use client";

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
    <section className={styles.content} aria-labelledby="plan-heading">
      <h1 id="plan-heading">Pick a plan.<br />Make room for your ideas.</h1>
      <form onSubmit={(event) => {
        event.preventDefault();
        if (complete.isPending) return;
        complete.mutate(data, { onSuccess: () => router.replace("/dashboard?welcome=1") });
      }} aria-busy={complete.isPending}>
        <fieldset className={styles.options} disabled={complete.isPending}><legend className={styles.srOnly}>Choose your account plan</legend><PlanCards selectable busy={complete.isPending} /></fieldset>
        <div className={styles.continue}>
          <div><strong>Free, selected for you</strong><p>5 briefs · Very limited AI usage (approx. 2–3 prompts) · No payment details needed</p></div>
          <button type="submit" aria-busy={complete.isPending} disabled={complete.isPending}>{complete.isPending ? "Creating your account…" : "Continue with Free"}<span aria-hidden="true">→</span></button>
          <p className={styles.caption}>Create my account and open my workspace</p>
          {complete.error && <p className={styles.error} role="alert">{complete.error.message} Your selection is saved here. Please try again.</p>}
        </div>
      </form>
      <p className={styles.footer}>Premium, Pro, and Team are coming soon. You can explore their planned features above.</p>
    </section>
  </main>;
}
