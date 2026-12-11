"use client";

import { useEffect, useId, useRef, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import Icon from "./icons";
import styles from "./dashboard.module.css";

const subscribeDialog = () => () => {};
const clientReady = () => true;
const serverReady = () => false;

export default function DashboardDialog({ title, onClose, children, className }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const mounted = useSyncExternalStore(subscribeDialog, clientReady, serverReady);
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, [mounted]);

  if (!mounted) return null;

  return createPortal(
    <dialog ref={ref} className={[styles.dialog, className].filter(Boolean).join(" ")} onSubmit={(event) => event.stopPropagation()} onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby={headingId}>
      <div className={styles.dialogHeading}><h2 id={headingId}>{title}</h2><button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button></div>
      {children}
    </dialog>, document.body
  );
}
