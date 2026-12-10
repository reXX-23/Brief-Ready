"use client";

import { useRouter } from "next/navigation";
import type { FormEvent } from "react";
import Link from "next/link";
import { Button } from "../shared";
import AuthShell from "./auth-shell";
import AuthLogo from "./auth-logo";
import styles from "./auth.module.css";

export default function EmailLoginScreen() {
  const router = useRouter();

  function continueWithEmail(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = new FormData(event.currentTarget).get("email");
    if (typeof email === "string") router.push(`/otp?email=${encodeURIComponent(email.trim())}`);
  }

  return (
    <AuthShell>
      <AuthLogo />
      <h1 id="auth-heading" className={styles.heading}>What’s your<br />email address?</h1>
      <form className={styles.emailForm} onSubmit={continueWithEmail}>
        <label className={styles.srOnly} htmlFor="email-address">Email address</label>
        <input id="email-address" name="email" type="email" autoComplete="email" inputMode="email" placeholder="Enter your email" required maxLength={254} />
        <Button className={styles.emailContinue} type="submit">Continue with email</Button>
      </form>
      <Link className={styles.backLink} href="/welcome">Back to sign in</Link>
    </AuthShell>
  );
}
