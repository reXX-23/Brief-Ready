"use client";

import { useEffect, useId, useRef } from "react";
import type { ReactNode } from "react";
import Icon from "./icons";
import styles from "./dashboard.module.css";

export default function DashboardDialog({ title, onClose, children, className }: { title: string; onClose: () => void; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const headingId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  return (
    <dialog ref={ref} className={[styles.dialog, className].filter(Boolean).join(" ")} onCancel={(event) => { event.preventDefault(); onClose(); }} aria-labelledby={headingId}>
      <div className={styles.dialogHeading}><h2 id={headingId}>{title}</h2><button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button></div>
      {children}
    </dialog>
  );
}
