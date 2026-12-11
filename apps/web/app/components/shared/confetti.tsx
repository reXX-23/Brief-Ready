import type { CSSProperties } from "react";
import styles from "./confetti.module.css";

const defaultColors = ["#e45b25", "#d5a02f", "#8b67d5", "#269975", "#3275c6", "#bd4280"];

type ConfettiProps = {
  count?: number;
  durationMs?: number;
  colors?: readonly string[];
};

/** A single shower of confetti. Mount inside a modal to keep it above its backdrop. */
export default function Confetti({ count = 96, durationMs = 5200, colors = defaultColors }: ConfettiProps) {
  const palette = colors.length ? colors : defaultColors;
  const pieces = Array.from({ length: Math.min(180, Math.max(0, Math.floor(count))) }, (_, index) => ({
    left: `${(index * 37 + 3) % 100}%`,
    delay: `${((index * 13) % 23) * 0.055}s`,
    duration: `${Math.max(1000, durationMs) * (0.85 + ((index * 7) % 13) * 0.025)}ms`,
    drift: `${((index * 31) % 241) - 120}px`,
    rotation: `${(index * 47) % 360}deg`,
    color: palette[index % palette.length],
    width: `${index % 9 === 0 ? 12 : 5 + (index % 5)}px`,
    height: `${index % 9 === 0 ? 12 : index % 5 === 0 ? 18 : 7 + (index % 6)}px`,
    round: index % 4 === 0,
    star: index % 9 === 0,
  }));

  return (
    <div className={styles.layer} aria-hidden="true">
      {pieces.map((piece, index) => (
        <span
          key={index}
          className={styles.fall}
          style={{
            left: piece.left,
            "--delay": piece.delay,
            "--duration": piece.duration,
            "--drift": piece.drift,
            "--rotation": piece.rotation,
          } as CSSProperties}
        >
          <span className={styles.sway}>
            <span className={styles.piece} data-star={piece.star || undefined} style={{
              backgroundColor: piece.color,
              width: piece.width,
              height: piece.height,
              borderRadius: piece.star ? "0" : piece.round ? "50%" : "1px",
            }} />
          </span>
        </span>
      ))}
    </div>
  );
}
