import AuthShell from "../auth/auth-shell";
import AuthLogo from "../auth/auth-logo";
import styles from "./profile-setup-loader.module.css";

export default function ProfileSetupLoader() {
  return (
    <AuthShell>
      <AuthLogo />
      <div className={styles.loader} role="status" aria-live="polite" aria-atomic="true">
        <div className={styles.orbit} aria-hidden="true">
          <span className={styles.ring} />
          <svg className={styles.profile} viewBox="0 0 32 32" fill="none">
            <circle cx="16" cy="11" r="5" />
            <path d="M6 27v-2a10 10 0 0 1 20 0v2" />
          </svg>
        </div>
        <h1 id="auth-heading" className={styles.heading}>Setting up your profile</h1>
        <p className={styles.description}>Making room for your next big idea.</p>
        <span className={styles.dots} aria-hidden="true"><span /><span /><span /></span>
      </div>
    </AuthShell>
  );
}
