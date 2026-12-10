"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoginButton } from "../shared";
import SetupStep from "./setup-step";
import { useSetup } from "./setup-state";
import styles from "./setup.module.css";

type TextStepProps = { field: "name" | "workspace"; step: number; title: string; description: string; label: string; placeholder: string; backHref: string; nextHref: string; buttonLabel?: string };

export default function TextStep({ field, step, title, description, label, placeholder, backHref, nextHref, buttonLabel = "Continue" }: TextStepProps) {
  const { data, update } = useSetup();
  const router = useRouter();
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = String(new FormData(event.currentTarget).get(field) ?? "").trim();
    if (!value) { setError(`Enter ${field === "name" ? "your name" : "a workspace name"}.`); return; }
    update({ [field]: value });
    router.push(nextHref);
  }

  return (
    <SetupStep step={step} title={title} description={description} backHref={backHref}>
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.srOnly} htmlFor={`setup-${field}`}>{label}</label>
        <input id={`setup-${field}`} name={field} defaultValue={data[field]} autoComplete={field === "name" ? "name" : "organization"} placeholder={placeholder} maxLength={80} required onChange={() => setError("")} aria-invalid={!!error} aria-describedby={error ? "setup-error" : undefined} />
        {error && <p id="setup-error" className={styles.error} role="alert">{error}</p>}
        <LoginButton type="submit">{buttonLabel}</LoginButton>
      </form>
    </SetupStep>
  );
}
