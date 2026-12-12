import AuthShell from "./auth-shell";
import { LoginButton } from "../shared";
import AuthLogo from "./auth-logo";
import ProviderIcon from "./provider-icon";
import styles from "./auth.module.css";

export default function WelcomeScreen() {
  return <AuthShell>
    <AuthLogo />
    <h1 id="auth-heading" className={styles.heading}>Sign in to BriefReady</h1>
    <div className={styles.providers}>
      <LoginButton href="/login" className={styles.providerButton}>
        <ProviderIcon provider="email" /><span>Continue with email</span>
      </LoginButton>
    </div>
    <p className={styles.status}>One code. You’re in.</p>
  </AuthShell>;
}
