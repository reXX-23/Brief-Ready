"use client";

import { AsyncForm } from "../shared/async-form";

import { useState } from "react";
import DashboardDialog from "./dashboard-dialog";
import Icon from "./icons";
import NewBriefButton from "./new-brief-button";
import { usePlanDialog } from "../../../features/plans/store";
import styles from "./new-brief-dialog.module.css";

export default function NewBriefDialog({ onManual, onPlan, onClose }: { onManual: (title: string, category: string) => Promise<boolean>; onPlan: () => void; onClose: () => void }) {
  const [manual, setManual] = useState(false);
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("Custom");
  const [customCategory, setCustomCategory] = useState("");
  const [error, setError] = useState("");
  return <DashboardDialog title={manual ? "Create a manual brief" : "Create a new brief"} onClose={onClose} className={styles.dialog}>
    {manual ? <AsyncForm className={styles.form} showPendingStatus={false} onSubmit={async (event) => {
      event.preventDefault();
      if (!title.trim()) { setError("Give your brief a name."); return; }
      const briefCategory = category === "Custom" ? customCategory.trim() || "Custom" : category;
      setError("");
      if (!await onManual(title.trim(), briefCategory) && !usePlanDialog.getState().open) setError("Your brief could not be saved. Please try again.");
    }}>
      {(pending) => <>
      <p className={styles.description}>Start with a blank brief. Add your own tables, cards, and notes.</p>
      <label htmlFor="new-brief-title">Brief name<input id="new-brief-title" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Website redesign" required maxLength={120} /></label>
      <label htmlFor="new-brief-category">What is this brief for?
        <select id="new-brief-category" value={category} onChange={(event) => setCategory(event.target.value)} disabled={pending}>
          {["Website", "App", "Design", "Campaign", "Custom"].map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
      {category === "Custom" && <label htmlFor="new-brief-custom-category">Custom brief type (optional)
        <input id="new-brief-custom-category" value={customCategory} onChange={(event) => setCustomCategory(event.target.value)} placeholder="e.g. Product launch, research, or event" maxLength={80} disabled={pending} />
      </label>}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <div className={styles.footer}><button type="button" className={styles.back} disabled={pending} onClick={() => setManual(false)}>Back</button><NewBriefButton type="submit" disabled={pending} aria-busy={pending} label={pending ? "Creating…" : "Create brief"} /></div>
      </>}
    </AsyncForm> : <div className={styles.content}>
      <p className={styles.description}>A clear brief starts here. Choose how you want to build it.</p>
      <div className={styles.options}>
        <button type="button" className={styles.option} onClick={() => setManual(true)}>
          <span className={styles.visual} aria-hidden="true"><span className={styles.paper}><span className={styles.paperIcon}><Icon name="compose" size={21} /></span><span className={styles.paperLine} /><span className={styles.paperLine} /><span className={styles.paperLine} /></span><span className={styles.visualBadge}><Icon name="plus" size={14} /></span></span>
          <span className={styles.optionCopy}><strong>Create manually</strong><span>Start with a blank canvas. Add your own tables, cards, and project details.</span></span>
          <span className={styles.optionAction}>Start writing<Icon name="arrow" size={16} /></span>
        </button>
        <button type="button" className={styles.option} onClick={onPlan}>
          <span className={`${styles.visual} ${styles.aiVisual}`} aria-hidden="true"><span className={styles.paper}><span className={styles.paperIcon}><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="m12 3 2.4 6.6L21 12l-6.6 2.4L12 21l-2.4-6.6L3 12l6.6-2.4L12 3Z" /><path d="m20 2 .7 2.3L23 5l-2.3.7L20 8l-.7-2.3L17 5l2.3-.7L20 2Z" /></svg></span><span className={styles.paperLine} /><span className={styles.paperLine} /><span className={styles.paperLine} /></span><span className={styles.visualBadge}><Icon name="brief" size={14} /></span></span>
          <span className={styles.optionCopy}><strong>Start from a request</strong><span>Save your project request and fill in the brief details.</span></span>
          <span className={styles.optionAction}>Describe your idea<Icon name="arrow" size={16} /></span>
        </button>
      </div>
    </div>}

  </DashboardDialog>;
}
