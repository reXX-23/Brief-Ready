"use client";

import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import PlanCards from "./plan-cards";
import styles from "./plan-dialog.module.css";
import type { AccountPlan } from "./api";
import type { PlanFeature } from "./store";

const limitMessages: Record<PlanFeature, string> = {
  briefs: "You have reached your account's brief limit. Free includes 5 briefs and Premium includes 20. Pro and Team offer unlimited briefs. Delete a brief to free a slot.",
  prompts: "You’ve used your Free AI prompts. You can keep editing your existing briefs manually or through MCP.",
  files: "File uploads and attachment access are not available on Free.",
  preview: "Preview is not available on Free. You can still edit and share your brief.",
  export: "Export is not available on Free. Your brief stays saved in your workspace.",
  templates: "Free includes the Fashion shopping app starter template. Other templates need a paid plan.",
};

export default function PlanDialog({ onClose, account, feature, intro = false, error, reason, busy = false, onBonus }: {
  onClose: () => void; account?: AccountPlan; feature?: PlanFeature | null; intro?: boolean;
  error?: string; reason?: string; busy?: boolean; onBonus?: () => void;
}) {
  return <DashboardDialog title="Pick a plan. Keep your ideas moving." onClose={onClose} showStorageError={false} className={styles.dialog}>
    <p className={styles.intro}>Start with Free. Explore what’s coming with Premium, Pro, and Team.</p>
    {intro && <p className={styles.notice}>Your account starts on Free: 2 AI prompts in total, 5 briefs with manual and MCP editing, and 1 starter template. File access, preview, and export are unavailable.</p>}
    {feature && <div className={styles.notice} role="status"><p>{reason || limitMessages[feature]}</p>{feature === "prompts" && account?.bonusAvailable && onBonus && <><p>You can claim 2 extra prompts once. After claiming, try your request again.</p><button type="button" onClick={onBonus} disabled={busy} aria-busy={busy}>{busy ? "Claiming…" : "Claim 2 extra prompts"}</button></>}{feature === "prompts" && account?.bonusClaimed && <p>Your one-time bonus has already been claimed.</p>}</div>}
    {error && <p className={styles.planError} role="alert">{error}</p>}
    <PlanCards account={account} />
    {intro && <button type="button" className={styles.continueButton} onClick={onClose} disabled={busy}>{busy ? "Continuing…" : "Continue with Free"}</button>}
    <p className={styles.footer}>Paid plans are coming soon and are not available to purchase yet.</p>
  </DashboardDialog>;
}
