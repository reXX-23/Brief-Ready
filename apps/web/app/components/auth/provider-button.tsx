import { LoginButton } from "../shared";
import ProviderIcon from "./provider-icon";
import styles from "./auth.module.css";

type ProviderButtonProps = {
  provider: "google" | "email" | "apple";
  label: string;
};

export default function ProviderButton({ provider, label }: ProviderButtonProps) {
  if (provider === "email") {
    return (
      <LoginButton href="/login" className={styles.providerButton}>
        <ProviderIcon provider={provider} />
        <span>{label}</span>
      </LoginButton>
    );
  }

  return (
    <LoginButton className={styles.providerButton} disabled title={`${provider === "google" ? "Google" : "Apple"} sign-in is not available yet`}>
      <ProviderIcon provider={provider} />
      <span>{label}</span>
    </LoginButton>
  );
}
