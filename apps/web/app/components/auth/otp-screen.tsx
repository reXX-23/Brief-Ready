"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { Button } from "../shared";
import AuthShell from "./auth-shell";
import AuthLogo from "./auth-logo";
import OtpCodeInput from "./otp-code-input";
import styles from "./auth.module.css";

export default function OtpScreen({ email }: { email?: string }) {
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: 6 }, () => ""));
  const [status, setStatus] = useState("");

  function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("Code verification isn’t available yet.");
  }

  return (
    <AuthShell>
      <AuthLogo />
      <h1 id="auth-heading" className={styles.heading}>Check your email</h1>
      <p className={styles.otpDescription}>Enter your 6-digit sign-in code{email && <><br /><span className={styles.emailAddress}>for {email}</span></>}.</p>
      <form className={styles.otpForm} onSubmit={verifyCode}>
        <OtpCodeInput value={digits} onChange={(next) => { setDigits(next); setStatus(""); }} />
        <Button className={styles.emailContinue} type="submit" disabled={!digits.every((digit) => /^\d$/.test(digit))}>Verify code</Button>
        {status && <p className={styles.formStatus} role="status">{status}</p>}
      </form>
      <Link className={styles.backLink} href="/welcome">Back to sign in</Link>
    </AuthShell>
  );
}
