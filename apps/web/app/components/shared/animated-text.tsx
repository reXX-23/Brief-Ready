import type { CSSProperties } from "react";
import styles from "./animated-text.module.css";

type AnimatedTextProps = {
  text: string;
  durationMs?: number;
};

export default function AnimatedText({ text, durationMs = 2600 }: AnimatedTextProps) {
  return (
    <span className={styles.mask}>
      <span
        key={text}
        className={styles.line}
        style={{ "--text-duration": `${durationMs}ms` } as CSSProperties}
      >
        {text}
      </span>
    </span>
  );
}
