"use client";

import { useEffect, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useSetupProfile } from "./hooks";
import { nextSetupStep, profileDraft } from "./types";
import styles from "../../app/components/setup/setup.module.css";
import LoadingScreen from "../../app/components/shared/loading-screen";

export default function AccountAccess({ children }: { children: ReactNode }) {
  const profile = useSetupProfile();
  const router = useRouter();
  const destination = profile.data && !profile.data.completed_at ? nextSetupStep(profileDraft(profile.data)) : null;
  useEffect(() => { if (destination) router.replace(destination); }, [destination, router]);
  if (profile.error && !profile.data) return <main className={styles.loading}><section role="alert"><h1>Unable to open your account</h1><p>{profile.error.message}</p><button type="button" onClick={() => { void profile.refetch(); }}>Try again</button></section></main>;
  if (!profile.data || destination) return <LoadingScreen />;
  return children;
}
