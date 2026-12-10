"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import Icon from "./icons";
import styles from "./dashboard.module.css";

export default function DashboardDialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} className={styles.dialog} onClose={onClose} aria-labelledby="dashboard-dialog-title">
      <div className={styles.dialogHeading}><h2 id="dashboard-dialog-title">{title}</h2><button type="button" className={styles.iconButton} onClick={onClose} aria-label="Close dialog"><Icon name="close" /></button></div>
      {children}
    </dialog>
  );
}
