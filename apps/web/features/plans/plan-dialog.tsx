"use client";

import DashboardDialog from "../../app/components/dashboard/dashboard-dialog";
import Icon from "../../app/components/shared/icons";
import styles from "./plan-dialog.module.css";
import type { AccountPlan } from "./api";
import type { PlanFeature } from "./store";

const freeFeatures = [
  { title: "Manual briefs and editing", description: "Write your own briefs, organize details, and make changes anytime." },
  { title: "MCP server — unlimited briefs", description: "Create and work with unlimited briefs through the MCP server using a supported assistant." },
  { title: "Tables, cards, and search", description: "Switch views, resize your table, and find the detail you need." },
  { title: "Sharing and collaboration", description: "Invite viewers or editors with a link or code." },
];
const premiumFeatures = [
  { title: "More prompts", description: "A larger allowance for creating and refining briefs." },
  { title: "More templates", description: "More starting points for different projects and workflows." },
  { title: "File access", description: "Work with uploads, attachments, and file-based references." },
  { title: "Preview and export", description: "Review your brief as a document and export a Markdown copy." },
  { title: "Expanded MCP features", description: "More ways to work with your briefs from connected assistants." },
  { title: "Everything in Free", description: "Keep your editing, organization, search, and sharing tools." },
];
const upcomingPlans = [
  { name: "Premium", price: "₹299", allowance: ["More prompts", "More templates"], features: premiumFeatures },
  { name: "Pro", price: "₹599", allowance: ["Higher prompt limits", "More template options"], features: [
    { title: "Everything in Premium", description: "Keep the planned Premium features alongside a larger allowance." },
    { title: "Higher prompt limits", description: "More room for ongoing projects and repeated refinements." },
    { title: "More template options", description: "More choices for starting and structuring your project briefs." },
    { title: "Advanced MCP workflows", description: "Additional ways to create and update briefs through connected assistants." },
    { title: "Files and references", description: "Bring reference files into more of your brief workflows." },
  ] },
  { name: "Team", price: "₹1,999", allowance: ["Shared prompt allowance", "More workspace controls"], features: [
    { title: "Everything in Pro", description: "Bring the planned Pro features into a shared team workflow." },
    { title: "Shared prompt allowance", description: "A shared allowance for people working together on project briefs." },
    { title: "More workspace controls", description: "Additional ways to organize your team's projects and workspace." },
    { title: "Team collaboration tools", description: "More support for reviewing and developing briefs together." },
    { title: "More access controls", description: "Additional options for managing how team members work with shared content." },
  ] },
];

const limitMessages: Record<PlanFeature, string> = {
  prompts: "You’ve used your Free AI prompts. Manual and MCP briefs remain unlimited.",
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
    {intro && <p className={styles.notice}>Your account starts on Free: 2 AI prompts in total, unlimited manual and MCP briefs, and 1 starter template. File access, preview, and export are unavailable.</p>}
    {feature && <div className={styles.notice} role="status"><p>{reason || limitMessages[feature]}</p>{feature === "prompts" && account?.bonusAvailable && onBonus && <><p>You can claim 2 extra prompts once. After claiming, try your request again.</p><button type="button" onClick={onBonus} disabled={busy} aria-busy={busy}>{busy ? "Claiming…" : "Claim 2 extra prompts"}</button></>}{feature === "prompts" && account?.bonusClaimed && <p>Your one-time bonus has already been claimed.</p>}</div>}
    {error && <p className={styles.planError} role="alert">{error}</p>}
    <div className={styles.plans}>
      <article className={styles.plan} aria-label="Free plan">
        <div className={styles.planHeading}><h3>Free</h3><span className={styles.current}>Current plan</span></div>
        <div className={styles.price}><strong>₹0</strong><span>Free to start</span></div>
        <div className={styles.allowance}><span><strong>{account?.promptLimit ?? 2}</strong> prompts total{account?.bonusClaimed ? " (including bonus)" : ""}</span><span><strong>1</strong> template</span>{account?.plan === "free" && <span>{account.promptsRemaining} prompts remaining</span>}</div>
        <button className={styles.currentButton} type="button" disabled>You’re on Free</button>
        <div className={styles.highlights}><h4>Plan highlights:</h4><ul>{freeFeatures.map((feature) => <li key={feature.title} title={feature.description}><Icon name="check" size={16} /><span>{feature.title}</span></li>)}{["No file access", "Preview unavailable", "Export unavailable"].map((label) => <li key={label} className={styles.excluded}><Icon name="close" size={16} /><span>{label}</span></li>)}</ul></div>
      </article>
      {upcomingPlans.map((plan) => <article key={plan.name} className={`${styles.plan} ${plan.name === "Premium" ? styles.premium : ""}`} aria-label={`${plan.name} plan`}>
        {plan.name === "Premium" && <div className={styles.comingSoon}>Coming soon</div>}
        <div className={styles.planHeading}><h3>{plan.name}</h3>{plan.name !== "Premium" && <span className={styles.future}>Coming soon</span>}</div>
        <div className={`${styles.price} ${styles.premiumPrice}`}><strong>{plan.price}</strong><span>Coming soon</span></div>
        <div className={styles.allowance}>{plan.allowance.map((allowance) => <span key={allowance}>{allowance}</span>)}</div>
        <button className={plan.name === "Premium" ? styles.premiumButton : styles.currentButton} type="button" disabled>{plan.name} is coming soon</button>
        <div className={styles.highlights}><h4>Planned highlights:</h4><ul>{plan.features.map((feature) => <li key={feature.title} title={feature.description}><Icon name="check" size={16} /><span>{feature.title}</span></li>)}</ul></div>
      </article>)}
    </div>
    {intro && <button type="button" className={styles.continueButton} onClick={onClose} disabled={busy}>{busy ? "Continuing…" : "Continue with Free"}</button>}
    <p className={styles.footer}>Paid plans are coming soon and are not available to purchase yet.</p>
  </DashboardDialog>;
}
