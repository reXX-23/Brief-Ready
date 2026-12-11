import type { ReactNode, TableHTMLAttributes } from "react";
import styles from "./table.module.css";

type TableProps = TableHTMLAttributes<HTMLTableElement> & {
  caption: string;
  children: ReactNode;
  containerClassName?: string;
};

export function Table({ caption, children, className, containerClassName, ...props }: TableProps) {
  return <div className={[styles.container, containerClassName].filter(Boolean).join(" ")}><table {...props} className={[styles.table, className].filter(Boolean).join(" ")}><caption className={styles.caption}>{caption}</caption>{children}</table></div>;
}
