"use client";

import { useEffect, useState } from "react";
import styles from "./profile-setup-loader.module.css";
import AnimatedText from "../shared/animated-text";

const messages = [
  "Setting up your profile",
  "Getting your workspace ready",
  "Bringing everything together",
];
const slideDurationMs = 2600;

export default function ProfileSetupLoader({ onComplete, name }: { onComplete: () => void; name?: string }) {
  const [messageIndex, setMessageIndex] = useState(0);
  const firstName = name?.trim().split(/\s+/)[0];

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      if (messageIndex === messages.length - 1) {
        onComplete();
      } else {
        setMessageIndex((index) => index + 1);
      }
    }, slideDurationMs);

    return () => window.clearTimeout(timeout);
  }, [messageIndex, onComplete]);

  return (
    <main className={styles.screen} aria-labelledby="auth-heading">
      <div className={styles.loader} role="status" aria-live="polite" aria-atomic="true">
        <h1 id="auth-heading" className={styles.heading}>
          <AnimatedText
            text={messageIndex === 0 && firstName ? `Welcome, ${firstName}.` : messages[messageIndex]!}
            durationMs={slideDurationMs}
          />
        </h1>
      </div>
    </main>
  );
}
