import type { ReactNode } from "react";
import styles from "./auth.module.css";

export default function AuthShell({ children }: { children: ReactNode }) {
  return <main className={styles.screen}><section className={styles.panel} aria-labelledby="auth-heading">{children}</section></main>;
}
