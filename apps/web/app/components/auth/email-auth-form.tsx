"use client";

import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuthUi } from "../../../features/auth/auth-store-provider";
import { useCodeCooldown, useRequestCode } from "../../../features/auth/hooks";
import { Button, LoginButton } from "../shared";
import AuthShell from "./auth-shell";
import AuthLogo from "./auth-logo";
import styles from "./auth.module.css";
import { oauthPath } from "../../../features/auth/oauth-return";

export default function EmailAuthForm({ authorizationId }: { authorizationId?: string }) {
  const requestCode = useRequestCode();
  const secondsLeft = useCodeCooldown();
  const notice = useAuthUi((state) => state.notice);
  const setNotice = useAuthUi((state) => state.setNotice);
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (requestCode.isPending || secondsLeft > 0) return;
    const data = new FormData(event.currentTarget);
    const email = String(data.get("email") || "").trim();
    setNotice(null);
    requestCode.mutate({ email }, { onSuccess: () => router.push(oauthPath("/otp", authorizationId)) });
  }

  return <AuthShell>
    <AuthLogo />
    <h1 id="auth-heading" className={styles.heading}>What’s your<br />email address?</h1>
    <p className={styles.otpDescription}>We’ll email you a code to sign in.</p>
    {notice && <p className={styles.formStatus} role="status">{notice}</p>}
    <form className={styles.emailForm} onSubmit={submit} aria-busy={requestCode.isPending}>
      <label className={styles.srOnly} htmlFor="email-address">Email address</label>
      <input id="email-address" name="email" type="email" autoComplete="email" inputMode="email"
        placeholder="Enter your email" required maxLength={254} disabled={requestCode.isPending} />
      {requestCode.isError && <p className={styles.formError} role="alert">{requestCode.error.message}</p>}
      <LoginButton type="submit" disabled={requestCode.isPending || secondsLeft > 0}>
        {requestCode.isPending ? "Sending code…" : secondsLeft > 0 ? `Try again in ${secondsLeft}s` : "Continue with email"}
      </LoginButton>
    </form>
    <Button variant="text" className={styles.backLink} href={authorizationId ? oauthPath("/oauth/consent", authorizationId) : "/welcome"}>
      {authorizationId ? "Back to authorization" : "Back to sign in"}
    </Button>
  </AuthShell>;
}
