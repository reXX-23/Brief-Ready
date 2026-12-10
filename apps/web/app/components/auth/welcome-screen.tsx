import AuthShell from "./auth-shell";
import Link from "next/link";
import AuthLogo from "./auth-logo";
import ProviderButton from "./provider-button";
import styles from "./auth.module.css";

export default function WelcomeScreen() {
  return (
    <AuthShell>
      <AuthLogo />
      <h1 id="auth-heading" className={styles.heading}>Sign in to BriefReady</h1>
      <div className={styles.providers}>
        <ProviderButton provider="google" label="Continue with Google" />
        <ProviderButton provider="email" label="Continue with email" />
        <ProviderButton provider="apple" label="Continue with Apple" />
      </div>
      <p className={styles.status}>Already have an account? <Link className={styles.loginLink} href="/login">Log in</Link></p>
    </AuthShell>
  );
}
