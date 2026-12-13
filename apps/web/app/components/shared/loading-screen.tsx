import styles from "./loading-screen.module.css";

export default function LoadingScreen({ message = "Loading your account…", compact = false }: { message?: string; compact?: boolean }) {
  return <div className={`${styles.screen} ${compact ? styles.compact : ""}`}>
    <div className={styles.content} role="status" aria-live="polite" aria-atomic="true">
      <span className={styles.indicator} aria-hidden="true" />
      <span className={styles.srOnly}>{message}</span>
    </div>
  </div>;
}
