"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Button, LoginButton } from "../shared";
import AuthShell from "./auth-shell";
import AuthLogo from "./auth-logo";
import OtpCodeInput from "./otp-code-input";
import styles from "./auth.module.css";

export default function OtpScreen({ email }: { email?: string }) {
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: 6 }, () => ""));
  const router = useRouter();

  function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (digits.every((digit) => /^\d$/.test(digit))) router.push("/setup/name");
  }

  return (
    <AuthShell>
      <AuthLogo />
      <h1 id="auth-heading" className={styles.heading}>Check your email</h1>
      <p className={styles.otpDescription}>Enter your 6-digit sign-in code{email && <><br /><span className={styles.emailAddress}>for {email}</span></>}.</p>
      <form className={styles.otpForm} onSubmit={verifyCode}>
        <OtpCodeInput value={digits} onChange={setDigits} />
        <LoginButton type="submit" disabled={!digits.every((digit) => /^\d$/.test(digit))}>Continue to setup</LoginButton>
      </form>
      <Button variant="text" className={styles.backLink} href="/welcome">Back to sign in</Button>
    </AuthShell>
  );
}
