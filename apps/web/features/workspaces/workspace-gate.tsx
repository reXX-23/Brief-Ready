"use client";

import type { ReactNode } from "react";
import { useCloudWorkspace } from "./hooks";
import { useWorkspaceUi } from "./ui-store";
import { Button } from "../../app/components/shared/button";
import styles from "../../app/components/auth/auth.module.css";

export function WorkspaceGate({ children }: { children: ReactNode }) {
  const workspace = useCloudWorkspace();
  const select = useWorkspaceUi((state) => state.select);
  if (!workspace.hydrated) return <main className={styles.screen}><section className={styles.panel}>
    <h1 className={styles.heading}>{workspace.error ? "Unable to open your workspace" : "Opening your workspace…"}</h1>
    {workspace.error ? <><p role="alert">{workspace.error.message}</p><Button onClick={() => { void workspace.retry(); }}>Try again</Button><Button variant="secondary" onClick={() => { select(null); window.location.assign("/dashboard"); }}>Open personal workspace</Button></> : <p role="status">Loading your saved briefs and sources.</p>}
  </section></main>;
  return <WorkspaceContent key={workspace.workspace.id}>{children}</WorkspaceContent>;
}

function WorkspaceContent({ children }: { children: ReactNode }) { return children; }
