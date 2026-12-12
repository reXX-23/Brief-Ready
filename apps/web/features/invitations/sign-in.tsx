"use client";

import { useState } from "react";
import { useRequestCode, useVerifyEmail, useCodeCooldown } from "../auth/hooks";
import { AsyncForm } from "../../app/components/shared/async-form";
import { Button } from "../../app/components/shared/button";
import styles from "./invitations.module.css";

export default function InvitationSignIn() {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const request = useRequestCode();
  const verify = useVerifyEmail();
  const cooldown = useCodeCooldown();
  return <section><h2>Sign in to continue</h2><p>Sign in with your account to accept. Your invitation stays here while you sign in.</p>
    <AsyncForm className={styles.form} onSubmit={async () => { await request.mutateAsync({ email }).catch(() => undefined); }}>
      <label>Email address<input type="email" autoComplete="email" required value={email} onChange={(event) => { setEmail(event.target.value); request.reset(); verify.reset(); setToken(""); }} /></label>
      <Button type="submit" aria-busy={request.isPending} disabled={request.isPending || cooldown > 0}>{request.isPending ? "Sending…" : cooldown > 0 ? `Resend in ${cooldown}s` : "Send sign-in code"}</Button>
      {request.error && <p role="alert" className={styles.error}>{request.error.message}</p>}
    </AsyncForm>
    {request.isSuccess && <AsyncForm className={styles.form} onSubmit={async () => { await verify.mutateAsync({ email, token }).catch(() => undefined); }}>
      <p>{request.data.testMode ? "Development login: use 123456 for your @example.com account. Invitation codes are entered after sign-in." : "Check your email for a six-digit sign-in code."}</p>
      <label>Sign-in code<input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" minLength={6} maxLength={6} required value={token} onChange={(event) => setToken(event.target.value)} /></label>
      <Button type="submit" aria-busy={verify.isPending} disabled={verify.isPending}>{verify.isPending ? "Signing in…" : "Sign in"}</Button>
      {verify.error && <p role="alert" className={styles.error}>{verify.error.message}</p>}
    </AsyncForm>}
  </section>;
}
