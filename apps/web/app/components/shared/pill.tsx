import type { HTMLAttributes, ReactNode } from "react";
import styles from "./pill.module.css";

type PillProps = HTMLAttributes<HTMLSpanElement> & {
  children: ReactNode;
  tone?: "neutral" | "green" | "blue" | "amber" | "purple";
  dot?: boolean;
};

export function Pill({ children, tone = "neutral", dot = false, className, ...props }: PillProps) {
  return <span {...props} className={[styles.pill, styles[tone], className].filter(Boolean).join(" ")}>{dot && <span className={styles.dot} aria-hidden="true" />}{children}</span>;
}
