"use client";

import type { ReactNode } from "react";
import { useCloudWorkspace } from "./hooks";
import { useWorkspaceUi } from "./ui-store";
import { Button } from "../../app/components/shared/button";
import styles from "../../app/components/auth/auth.module.css";
import LoadingScreen from "../../app/components/shared/loading-screen";
import { usePathname, useRouter } from "next/navigation";

export function WorkspaceGate({ children }: { children: ReactNode }) {
  const workspace = useCloudWorkspace();
  const select = useWorkspaceUi((state) => state.select);
  const activeId = useWorkspaceUi((state) => state.activeId);
  const pathname = usePathname();
  const router = useRouter();
  const isBriefLibrary = pathname === "/dashboard" || pathname === "/dashboard/briefs";
  if (!workspace.hydrated && !workspace.error && !isBriefLibrary) return <LoadingScreen message="Loading your workspace…" />;
  if (!workspace.hydrated && workspace.error) return <main className={styles.screen}><section className={styles.panel}>
    <h1 className={styles.heading}>{workspace.error ? "Unable to open your workspace" : "Opening your workspace…"}</h1>
    {workspace.error ? <><p role="alert">{workspace.error.message}</p><Button onClick={() => { void workspace.retry(); }}>Try again</Button><Button variant="secondary" onClick={() => { select(null); router.replace("/dashboard"); }}>Open personal workspace</Button></> : <p role="status">Loading your saved briefs and sources.</p>}
  </section></main>;
  return <WorkspaceContent key={activeId ?? "personal"}>{children}</WorkspaceContent>;
}

function WorkspaceContent({ children }: { children: ReactNode }) { return children; }
