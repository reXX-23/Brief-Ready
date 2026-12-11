"use client";

import { useEffect, useState } from "react";
import styles from "./profile-setup-loader.module.css";

const messages = [
  "Setting up your profile",
  "Making room for your ideas",
  "Getting your workspace ready",
  "Bringing everything together",
  "Your next big idea starts here",
];
const slideDurationMs = 2600;

export default function ProfileSetupLoader({ onComplete }: { onComplete: () => void }) {
  const [messageIndex, setMessageIndex] = useState(0);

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
        <div className={styles.textWindow}>
          <h1
            key={messageIndex}
            id="auth-heading"
            className={styles.heading}
            style={{ animationDuration: `${slideDurationMs}ms` }}
          >
            <span className={styles.shimmer}>{messages[messageIndex]}</span>
          </h1>
        </div>
      </div>
    </main>
  );
}
