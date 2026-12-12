"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuthUser } from "./hooks";
import { oauthPath } from "./oauth-return";
import { useSetupProfile } from "../setup/hooks";
import { nextSetupStep, profileDraft } from "../setup/types";
import styles from "../../app/components/auth/auth.module.css";

export function GuestGate({
  children,
  authorizationId,
}: {
  children: ReactNode;
  authorizationId?: string;
}) {
  const auth = useAuthUser();
  const profile = useSetupProfile();
  const router = useRouter();
  const destination = !auth.data
    ? null
    : authorizationId
      ? oauthPath("/oauth/consent", authorizationId)
      : profile.data
        ? profile.data.completed_at
          ? "/dashboard"
          : nextSetupStep(profileDraft(profile.data))
        : null;

  useEffect(() => {
    if (destination) router.replace(destination);
  }, [destination, router]);

  const failure =
    !auth.data && auth.isError
      ? auth.error
      : auth.data && !authorizationId && !profile.data && profile.isError
        ? profile.error
        : null;
  if (failure)
    return (
      <main className={styles.screen}>
        <section className={styles.panel}>
          <h1 className={styles.heading}>Unable to check your session</h1>
          <p role="alert" className={styles.otpDescription}>
            {failure.message}
          </p>
          <button
            type="button"
            className={styles.retryButton}
            disabled={auth.isFetching || profile.isFetching}
            onClick={() => {
              if (auth.data) void profile.refetch();
              else void auth.refetch();
            }}
          >
            Try again
          </button>
        </section>
      </main>
    );
  if (auth.isPending || auth.data)
    return (
      <main className={styles.screen}>
        <p role="status">Opening your account…</p>
      </main>
    );
  return children;
}
