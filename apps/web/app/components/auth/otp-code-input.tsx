"use client";

import { useRef } from "react";
import type { KeyboardEvent } from "react";
import styles from "./auth.module.css";

type OtpCodeInputProps = { value: string[]; onChange: (digits: string[]) => void; disabled?: boolean; invalid?: boolean };

export default function OtpCodeInput({ value, onChange, disabled, invalid }: OtpCodeInputProps) {
  const inputs = useRef<(HTMLInputElement | null)[]>([]);

  function fillCode(index: number, raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, value.length);
    if (!digits) {
      if (!raw) onChange(value.map((digit, position) => position === index ? "" : digit));
      return;
    }
    const start = digits.length === value.length ? 0 : index;
    const next = [...value];
    [...digits].forEach((digit, offset) => { if (start + offset < next.length) next[start + offset] = digit; });
    onChange(next);
    inputs.current[Math.min(start + digits.length, value.length - 1)]?.focus();
  }

  function navigate(index: number, event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Backspace") {
      event.preventDefault();
      const target = value[index] ? index : Math.max(0, index - 1);
      onChange(value.map((digit, position) => position === target ? "" : digit));
      inputs.current[target]?.focus();
    } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      const target = index + (event.key === "ArrowLeft" ? -1 : 1);
      inputs.current[Math.max(0, Math.min(target, value.length - 1))]?.focus();
    }
  }

  return (
    <fieldset className={styles.otpFieldset} disabled={disabled} aria-invalid={invalid}>
      <legend className={styles.srOnly}>Six-digit verification code</legend>
      <div className={styles.otpBoxes}>
        {value.map((digit, index) => (
          <input key={index} ref={(node) => { inputs.current[index] = node; }} className={styles.otpDigit} type="text" name={`code-${index}`} inputMode="numeric" pattern="[0-9]" maxLength={value.length} autoComplete={index === 0 ? "one-time-code" : "off"} aria-label={`Digit ${index + 1} of ${value.length}`} value={digit} required onChange={(event) => fillCode(index, event.target.value)} onKeyDown={(event) => navigate(index, event)} onFocus={(event) => event.currentTarget.select()} onPaste={(event) => { event.preventDefault(); fillCode(index, event.clipboardData.getData("text")); }} />
        ))}
      </div>
    </fieldset>
  );
}
