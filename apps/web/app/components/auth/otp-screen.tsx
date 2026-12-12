"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAuthUi } from "../../../features/auth/auth-store-provider";
import { useCodeCooldown, useRequestCode, useVerifyEmail } from "../../../features/auth/hooks";
import { Button, LoginButton } from "../shared";
import AuthShell from "./auth-shell";
import AuthLogo from "./auth-logo";
import OtpCodeInput from "./otp-code-input";
import { setupApi } from "../../../features/setup/api";
import { setupProfileKey } from "../../../features/setup/hooks";
import { nextSetupStep, profileDraft } from "../../../features/setup/types";
import styles from "./auth.module.css";
import { oauthPath } from "../../../features/auth/oauth-return";

export default function OtpScreen({ email, authorizationId }: { email?: string; authorizationId?: string }) {
  const [digits, setDigits] = useState<string[]>(() => Array.from({ length: 6 }, () => ""));
  const pendingEmail = useAuthUi((state) => state.pendingEmail);
  const pendingTestMode = useAuthUi((state) => state.pendingTestMode);
  const testMode = pendingTestMode && (!email || email === pendingEmail);
  const setPendingEmail = useAuthUi((state) => state.setPendingEmail);
  const currentEmail = email || pendingEmail;
  const verify = useVerifyEmail();
  const [opening, setOpening] = useState(false);
  const queryClient = useQueryClient();
  const resend = useRequestCode();
  const secondsLeft = useCodeCooldown();
  const router = useRouter();
  const codeComplete = digits.every((digit) => /^\d$/.test(digit));

  function verifyCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!codeComplete || verify.isPending || opening) return;
    const emailAddress = currentEmail || String(new FormData(event.currentTarget).get("email") || "").trim();
    setPendingEmail(emailAddress);
    verify.mutate({ email: emailAddress, token: digits.join("") }, {
      onSuccess: async ({ user }) => {
        setOpening(true);
        if (authorizationId) {
          router.replace(oauthPath("/oauth/consent", authorizationId));
          return;
        }
        try {
          const profile = await queryClient.fetchQuery({
            queryKey: setupProfileKey(user.id), queryFn: () => setupApi.get(), staleTime: 0,
          });
          router.replace(profile.completed_at ? "/dashboard" : nextSetupStep(profileDraft(profile)));
        } catch {
          router.replace("/setup/name");
        }
      },
    });
  }

  if (opening) return <AuthShell>
    <AuthLogo />
    <h1 id="auth-heading" className={styles.heading}>Opening your account</h1>
    <p className={styles.otpDescription} role="status">Loading your saved setup…</p>
  </AuthShell>;

  return <AuthShell>
    <AuthLogo />
    <h1 id="auth-heading" className={styles.heading}>{testMode ? "Enter your test code" : "Check your email"}</h1>
    <p className={styles.otpDescription}>
      {testMode ? "Use 123456 to sign in" : "Enter your 6-digit sign-in code"}{currentEmail && <><br />
        <span className={styles.emailAddress}>for {currentEmail}</span></>}.
    </p>
    <form className={styles.otpForm} onSubmit={verifyCode} aria-busy={verify.isPending || opening}>
      {!currentEmail && <label className={styles.field} htmlFor="verification-email">Email address
        <input id="verification-email" name="email" type="email" autoComplete="email" required
          className={styles.emailInput} maxLength={254} placeholder="Enter your signup email" />
      </label>}
      <OtpCodeInput value={digits} onChange={setDigits} disabled={verify.isPending || resend.isPending || opening} invalid={verify.isError} />
      {verify.isError && <p className={styles.formError} role="alert">{verify.error.message}</p>}
      <LoginButton type="submit" disabled={!codeComplete || verify.isPending || opening}>
        {opening ? "Opening your account…" : verify.isPending ? "Verifying…" : authorizationId ? "Continue to authorization" : "Continue to setup"}
      </LoginButton>
    </form>
    <p className={styles.formStatus}>{testMode ? "Development test mode. No email is sent."
      : "Check your spam folder if the email hasn’t arrived."}</p>
    {currentEmail && !testMode && <Button variant="text" className={styles.resendButton}
      disabled={secondsLeft > 0 || resend.isPending || verify.isPending || opening}
      onClick={() => resend.mutate({ email: currentEmail }, {
        onSuccess: () => { setDigits(Array.from({ length: 6 }, () => "")); verify.reset(); },
      })}>
      {resend.isPending ? "Sending code…" : secondsLeft > 0 ? `Resend code in ${secondsLeft}s` : "Resend code"}
    </Button>}
    {resend.isSuccess && <p className={styles.formStatus} role="status">A new sign-in code was requested.</p>}
    {resend.isError && <p className={styles.formError} role="alert">{resend.error.message}</p>}
    <Button variant="text" className={styles.backLink} href={oauthPath("/login", authorizationId)}>Use a different email</Button>
  </AuthShell>;
}
