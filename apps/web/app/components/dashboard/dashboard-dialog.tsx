"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { useIsMutating } from "@tanstack/react-query";
import { useWorkspaceUi } from "../../../features/workspaces/ui-store";
import Icon from "./icons";
import styles from "./dashboard.module.css";

const subscribeDialog = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export default function DashboardDialog({ title, onClose, children, className, showStorageError = true }: { title: string; onClose: () => void; children: ReactNode; className?: string; showStorageError?: boolean }) {
  const mounted = useSyncExternalStore(subscribeDialog, clientReady, serverReady);
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  const saving = useIsMutating({ mutationKey: ["workspace-write"] }) > 0;
  const storageError = useWorkspaceUi((state) => state.error);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, [mounted]);

  if (!mounted) return null;

  return createPortal(
    <dialog ref={ref} inert={saving || undefined} aria-busy={saving} className={[styles.dialog, className].filter(Boolean).join(" ")} onSubmit={(event) => event.stopPropagation()} onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }} aria-labelledby={headingId}>
      <div className={styles.dialogHeading}><h2 id={headingId}>{title}</h2><button type="button" disabled={saving} className={styles.iconButton} onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button></div>
      {showStorageError && storageError && <p className={styles.error} role="alert">{storageError}</p>}
      {children}
    </dialog>, document.body
  );
}
