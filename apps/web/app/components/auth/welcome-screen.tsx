import AuthShell from "./auth-shell";
import AuthLogo from "./auth-logo";
import ProviderButton from "./provider-button";
import styles from "./auth.module.css";

export default function WelcomeScreen() {
  return <AuthShell>
    <AuthLogo />
    <h1 id="auth-heading" className={styles.heading}>Sign in to BriefReady</h1>
    <div className={styles.providers}>
      <ProviderButton provider="email" label="Continue with email" />
      <ProviderButton provider="google" label="Continue with Google" />
      <ProviderButton provider="apple" label="Continue with Apple" />
    </div>
    <p className={styles.status}>One code. You’re in.</p>
  </AuthShell>;
}
