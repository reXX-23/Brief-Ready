import Link from "next/link";
import Icon from "../../app/components/shared/icons";
import type { AccountPlan } from "./api";
import styles from "./plan-dialog.module.css";

const offers = [
  { id: "free", name: "Free", price: "₹0", briefs: "5 briefs", features: ["5 briefs across your account", "Very limited AI usage (approx. 2–3 prompts)", "1 starter template", "Manual and MCP editing", "Images in brief tables", "Brief preview", "Share briefs with viewer or editor access", "Tables, cards, and search"], excluded: ["AI attachment reading, audio, and documents unavailable", "Export unavailable"] },
  { id: "premium", name: "Premium", price: "₹299", briefs: "20 briefs", features: ["More prompts", "More templates", "File access", "Preview and export", "Everything in Free"] },
  { id: "pro", name: "Pro", price: "₹599", briefs: "Unlimited briefs", features: ["Higher prompt limits", "More template options", "Advanced MCP workflows", "Everything in Premium"] },
  { id: "team", name: "Team", price: "₹1,999", briefs: "Unlimited briefs", features: ["Shared prompt allowance", "More workspace controls", "Team collaboration tools", "More access controls", "Everything in Pro"] },
] as const;

export default function PlanCards({ account, selectable = false, busy = false, freePlanHref }: {
  account?: AccountPlan; selectable?: boolean; busy?: boolean; freePlanHref?: string;
}) {
  return <div className={styles.plans}>{offers.map((offer) => {
    const free = offer.id === "free";
    const premium = offer.id === "premium";
    const current = account?.plan === offer.id;
    return <article key={offer.id} className={`${styles.plan} ${premium ? styles.premium : ""} ${selectable && free ? styles.selected : ""}`} aria-label={`${offer.name} plan`}>
      {premium && <div className={styles.comingSoon}>Coming soon</div>}
      <div className={styles.planHeading}><h3>{offer.name}</h3>
        {!premium && <span className={free ? styles.current : styles.future}>{free ? selectable ? "Selected" : current ? "Current plan" : "Free" : "Coming soon"}</span>}
      </div>
      <div className={`${styles.price} ${premium ? styles.premiumPrice : ""}`}><strong>{premium ? "—" : offer.price}</strong><span>{premium ? "Pricing will be announced at launch" : free ? "Free to start" : "Coming soon"}</span></div>
      <div className={styles.allowance}><strong>{offer.briefs}</strong>
        {free ? <><span>Very limited AI usage (approx. 2–3 prompts)</span><span>1 template</span></> : <><span>{offer.features[0]}</span>{premium && <span>More templates</span>}</>}
        {current && <span>{account.briefsUsed} / {account.briefLimit ?? "unlimited"} briefs used</span>}
        {current && free && <span>{account.promptsRemaining} prompts remaining</span>}
      </div>
      {selectable && free ? <label className={styles.selectPlan}><input type="radio" name="plan" value="free" defaultChecked disabled={busy} />Free plan selected<Icon name="check" size={16} /></label>
        : free && freePlanHref ? <Link href={freePlanHref} className={`${styles.currentButton} ${styles.startLink}`}>Get started with Free</Link>
        : <button className={premium ? styles.premiumButton : styles.currentButton} type="button" disabled>{free ? current ? "You’re on Free" : "Free plan" : `${offer.name} is coming soon`}</button>}
      <div className={styles.highlights}><h4>{free ? "Plan highlights:" : "Planned highlights:"}</h4><ul>
        {offer.features.map((feature) => <li key={feature}><Icon name="check" size={16} /><span>{feature}</span></li>)}
        {"excluded" in offer && offer.excluded.map((feature) => <li key={feature} className={styles.excluded}><Icon name="close" size={16} /><span>{feature}</span></li>)}
      </ul></div>
    </article>;
  })}</div>;
}
