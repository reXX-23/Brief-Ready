"use client";

import Link from "next/link";
import { useState } from "react";
import Icon from "../../app/components/shared/icons";
import { useWorkspace } from "../../app/components/dashboard/workspace-store";
import type { Brief } from "../../app/components/dashboard/workspace-types";
import { usePlanningSession } from "./hooks/use-planning-session";
import { applyPlanningSession } from "./lib/plan-brief";
import { PlanOutline } from "./components/plan-outline";
import { PlanLoading } from "./components/plan-loading";
import { PlanChat } from "./components/plan-chat";
import type { PlanningSession } from "./types";
import styles from "./planning.module.css";

export default function PlanningPage({ briefId }: { briefId: string }) {
  const { workspace, updateBrief, hydrated } = useWorkspace();
  const brief = workspace.briefs.find((entry) => entry.id === briefId);
  if (!hydrated) return <div className={styles.hydrating} role="status">Opening your planning workspace...</div>;
  if (!brief) return <section className={styles.missing}><Icon name="brief" size={32} /><h1>Plan not found</h1><p>Open a saved brief or start with a new idea.</p><Link href="/dashboard/briefs">Back to briefs</Link></section>;
  return <PlanningWorkspace key={brief.id} brief={brief} onPersist={(session) => updateBrief(brief.id, (current) => applyPlanningSession(current, session))} />;
}
function PlanningWorkspace({ brief, onPersist }: { brief: Brief; onPersist: (session: PlanningSession) => boolean }) {
  const planner = usePlanningSession(brief, onPersist);
  const [mobilePane, setMobilePane] = useState<"details" | "chat">("details");
  const { session } = planner;
  const ready = session.status === "ready" && !!session.plan;
  const selectedPages = session.plan?.pages.filter((entry) => entry.selected).length ?? 0;
  const selectedFeatures = session.plan?.features.filter((entry) => entry.selected).length ?? 0;
  return <div className={styles.workspace}>
    <header className={styles.toolbar}><div className={styles.toolbarIdentity}><Link href="/dashboard/briefs" className={styles.backLink}><Icon name="arrow" size={15} /><span>Briefs</span></Link><span className={styles.toolbarDivider} /><span className={styles.workspaceTitle}>Application plan</span><span className={styles.demoBadge}>Demo preview</span></div><div className={styles.toolbarActions}><span className={styles.privateBadge}><Icon name="lock" size={13} />Private</span><span className={styles.saved}>{planner.saveError ? "Unsaved changes" : "Saved locally"}</span>{ready && <Link className={styles.viewBrief} href={`/dashboard/briefs/${encodeURIComponent(brief.id)}`} aria-disabled={!!planner.saveError} onClick={(event) => { if (planner.saveError) event.preventDefault(); }}>View brief<Icon name="arrow" size={15} /></Link>}</div></header>
    <div className={styles.mobileSwitcher} role="group" aria-label="Planning workspace view"><button type="button" aria-pressed={mobilePane === "details"} onClick={() => setMobilePane("details")}><Icon name="table" size={15} />Brief details</button><button type="button" aria-pressed={mobilePane === "chat"} onClick={() => setMobilePane("chat")}><Icon name="compose" size={15} />Customize chat</button></div>
    {planner.saveError && <div className={styles.saveError} role="alert"><p>{planner.saveError}</p><button type="button" onClick={planner.retrySave}>Retry saving</button></div>}
    <div className={styles.panels}><section className={styles.detailsPane} data-active={mobilePane === "details"} aria-label="Editable application plan"><div className={styles.documentHeading}><div><span className={styles.documentKicker}>FROM IDEA TO A CLEAR BRIEF</span><h1>Let&apos;s plan your application.</h1><p>A starting point you can shape, one detail at a time.</p></div><span className={styles.categoryTag}>{brief.category}</span></div>
      {session.status === "generating" ? <PlanLoading onStop={planner.stop} /> : session.status === "error" ? <section className={styles.errorState} role="alert"><span className={styles.errorIcon}><Icon name="brief" size={24} /></span><h2>Let&apos;s try that again</h2><p>{session.error || "Your plan could not be prepared."}</p><div className={styles.preservedPrompt}><span>YOUR ORIGINAL IDEA</span><p>{brief.request}</p></div><button type="button" className={styles.primaryAction} onClick={planner.retry}><Icon name="workflow" size={16} />Try again</button></section> : session.plan && <><div className={styles.planMeta}><span><i />{planner.chatPending ? "Applying your change..." : "Your plan is ready to customize"}</span><span>{selectedPages} pages<span aria-hidden="true"> / </span>{selectedFeatures} features</span></div><PlanOutline plan={session.plan} onChange={planner.edit} disabled={planner.chatPending} /></>}
    </section><div className={styles.chatPane} data-active={mobilePane === "chat"}><PlanChat messages={session.messages} ready={ready} busy={planner.chatPending} error={planner.chatError} onSend={(text) => { void planner.send(text); }} onRetry={planner.retryChat} /></div></div>
  </div>;
}
