"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthUser } from "../auth/hooks";
import { useSetupProfile } from "./hooks";
import { SetupStoreProvider, useSetupStore } from "./store-provider";
import { nextSetupStep, setupSteps } from "./types";
import styles from "../../app/components/setup/setup.module.css";
import LoadingScreen from "../../app/components/shared/loading-screen";

function SetupRouteGuard({ children }: { children: ReactNode }) {
  const data = useSetupStore((state) => state.data);
  const completedOnEntry = useSetupStore((state) => state.completedOnEntry);
  const path = usePathname();
  const router = useRouter();
  const missing = setupSteps.findIndex((step) => !data[step.field].trim());
  const current = setupSteps.findIndex((step) => step.path === path);
  const redirect = completedOnEntry ? "/dashboard"
    : (path === "/setup/complete" || path === "/setup/plans") && missing >= 0 ? nextSetupStep(data)
    : missing >= 0 && current > missing ? setupSteps[missing]!.path : null;
  useEffect(() => {
    if (redirect) router.replace(redirect);
  }, [redirect, router]);
  return redirect ? <LoadingScreen message="Loading your setup…" /> : children;
}

export default function SetupProvider({ children }: { children: ReactNode }) {
  const { data: user } = useAuthUser();
  const profile = useSetupProfile();
  if (profile.isError && !profile.data) {
    return <main className={styles.loading}><section role="alert">
      <h1>Unable to load your setup</h1><p>{profile.error.message}</p>
      <button type="button" disabled={profile.isFetching} onClick={() => { void profile.refetch(); }}>Try again</button>
    </section></main>;
  }
  if (!user || !profile.data) return <LoadingScreen message="Loading your setup…" />;
  return <SetupStoreProvider key={user.id} profile={profile.data}>
    <SetupRouteGuard>{children}</SetupRouteGuard>
  </SetupStoreProvider>;
}
