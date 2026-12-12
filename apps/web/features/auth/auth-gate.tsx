"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useAuthUser } from "./hooks";
import styles from "../../app/components/auth/auth.module.css";

export default function AuthGate({ children }: { children: ReactNode }) {
  const auth = useAuthUser();
  const router = useRouter();
  useEffect(() => {
    if (auth.isSuccess && !auth.data) router.replace("/login");
  }, [auth.isSuccess, auth.data, router]);

  if (auth.isError && !auth.data) {
    return (
      <main className={styles.screen}>
        <section className={styles.panel}>
          <h1 className={styles.heading}>Unable to check your session</h1>
          <p className={styles.otpDescription} role="alert">
            {auth.error.message}
          </p>
          <button
            type="button"
            className={styles.retryButton}
            disabled={auth.isFetching}
            onClick={() => {
              void auth.refetch();
            }}
          >
            Try again
          </button>
        </section>
      </main>
    );
  }
  if (auth.isPending || !auth.data) {
    return (
      <main className={styles.screen}>
        <p role="status">Checking your session…</p>
      </main>
    );
  }
  return children;
}
