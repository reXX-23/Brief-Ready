import styles from "./navbar.module.css";

export function Chevron() {
  return (
    <svg className={styles.chevron} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
      <path d="m2.5 4.5 3.5 3 3.5-3" />
    </svg>
  );
}

export function ArrowCircle() {
  return (
    <svg className={styles.arrow} width="34" height="34" viewBox="0 0 34 34" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="17" cy="17" r="12.5" />
      <path d="M12.5 17h9M18 12.8l4.2 4.2-4.2 4.2" />
    </svg>
  );
}
