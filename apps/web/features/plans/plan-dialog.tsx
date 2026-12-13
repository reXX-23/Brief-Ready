"use client";

import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import PlanCards from "./plan-cards";
import styles from "./plan-dialog.module.css";
import type { AccountPlan } from "./api";
import type { PlanFeature } from "./store";

const limitMessages: Record<PlanFeature, string> = {
  briefs: "You have reached your account's brief limit. Free includes 5 briefs and Premium includes 20. Pro and Team offer unlimited briefs. Delete a brief to free a slot.",
  prompts: "You’ve used your Free AI prompts. You can keep editing your existing briefs manually or through MCP.",
  files: "AI attachment reading, audio, and documents require a paid plan. Images saved in brief tables are included on Free.",
  briefImages: "Images in brief tables are included on Free. Please retry or check your access to this brief.",
  preview: "Preview is included on Free. Please retry or check that you have access to this brief.",
  export: "Export is not available on Free. Your brief stays saved in your workspace.",
  templates: "Free includes the Fashion shopping app starter template. Other templates need a paid plan.",
};

export default function PlanDialog({ onClose, account, feature, intro = false, error, reason, busy = false, onBonus }: {
  onClose: () => void; account?: AccountPlan; feature?: PlanFeature | null; intro?: boolean;
  error?: string; reason?: string; busy?: boolean; onBonus?: () => void;
}) {
  return <DashboardDialog title="Pick a plan. Keep your ideas moving." onClose={onClose} showStorageError={false} className={styles.dialog}>
    <p className={styles.intro}>Free includes 5 briefs with preview and sharing. Export requires a paid plan. Explore what’s coming with Premium, Pro, and Team.</p>
    {intro && <p className={styles.notice}>Your account starts on Free: very limited AI usage (approx. 2–3 prompts), 5 briefs with manual and MCP editing, image attachments in brief tables, preview, and 1 starter template. AI attachment reading, audio, documents, and export require a paid plan.</p>}
    {feature && <div className={styles.notice} role="status"><p>{reason || limitMessages[feature]}</p>{feature === "prompts" && account?.bonusAvailable && onBonus && <><p>You can claim 2 extra prompts once. After claiming, try your request again.</p><button type="button" onClick={onBonus} disabled={busy} aria-busy={busy}>{busy ? "Claiming…" : "Claim 2 extra prompts"}</button></>}{feature === "prompts" && account?.bonusClaimed && <p>Your one-time bonus has already been claimed.</p>}</div>}
    {error && <p className={styles.planError} role="alert">{error}</p>}
    <PlanCards account={account} />
    {intro && <button type="button" className={styles.continueButton} onClick={onClose} disabled={busy}>{busy ? "Continuing…" : "Continue with Free"}</button>}
  </DashboardDialog>;
}
