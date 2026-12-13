"use client";

import { useState } from "react";
import { useWorkspaceRouter as useRouter } from "../../../features/workspaces/navigation";
import { Button } from "../shared/button";
import Confetti from "../shared/confetti";
import DashboardDialog from "./dashboard-dialog";
import Icon from "./icons";
import styles from "./welcome-dialog.module.css";
import BrandLogo from "../shared/brand-logo";
import { useSetupProfile } from "../../../features/setup/hooks";

export default function WelcomeDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const { data: profile } = useSetupProfile();
  const firstName = profile?.name.trim().split(/\s+/)[0];

  function dismiss() {
    setOpen(false);
    router.replace("/dashboard", { scroll: false });
    window.requestAnimationFrame(() => document.getElementById("dashboard-request")?.focus());
  }

  if (!open) return null;

  return (
    <DashboardDialog title="Welcome to BriefReady" onClose={dismiss} className={styles.dialog}>
      <Confetti count={96} durationMs={5200} />
      <div className={styles.content}>
        <BrandLogo />
        <h3 className={styles.ready}>{firstName ? `Welcome, ${firstName}.` : "Welcome to your workspace."}</h3>
        <p className={styles.subtitle}>Your workspace is ready.</p>
        <p className={styles.description}>Every great project starts with a little clarity. Share your idea, bring in your notes, and make your first brief.</p>
        <Button shape="pill" className={styles.start} onClick={dismiss}>Let&apos;s get started<Icon name="arrow" size={16} /></Button>
      </div>
    </DashboardDialog>
  );
}
