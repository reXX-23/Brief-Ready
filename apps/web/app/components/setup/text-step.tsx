"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useCompleteSetup, useSaveSetupStep } from "../../../features/setup/hooks";
import { profileDraft } from "../../../features/setup/types";
import { LoginButton } from "../shared";
import SetupStep from "./setup-step";
import { useSetup } from "./setup-state";
import styles from "./setup.module.css";

type TextStepProps = { field: "name" | "workspace"; title: string; label: string;
  placeholder: string; backHref: string; nextHref: string; buttonLabel?: string };

export default function TextStep({ field, title, label, placeholder, backHref, nextHref,
  buttonLabel = "Continue" }: TextStepProps) {
  const { data, update } = useSetup();
  const router = useRouter();
  const save = useSaveSetupStep();
  const complete = useCompleteSetup();
  const mutation = field === "workspace" ? complete : save;
  const [validationError, setValidationError] = useState("");
  const error = validationError || mutation.error?.message;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const value = data[field].trim();
    if (!value) { setValidationError(`Enter ${field === "name" ? "your name" : "a workspace name"}.`); return; }
    if (field === "workspace") {
      complete.mutate({ ...data, workspace: value }, {
        onSuccess: (profile) => { update(profileDraft(profile)); router.push(nextHref); },
      });
    } else {
      save.mutate({ name: value }, {
        onSuccess: (profile) => { update({ name: profile.name }); router.push(nextHref); },
      });
    }
  }

  return <SetupStep title={title} backHref={backHref} busy={mutation.isPending}>
    <form className={styles.form} onSubmit={submit} aria-busy={mutation.isPending}>
      <label className={styles.srOnly} htmlFor={`setup-${field}`}>{label}</label>
      <input id={`setup-${field}`} name={field} value={data[field]}
        autoComplete={field === "name" ? "name" : "organization"} placeholder={placeholder}
        maxLength={80} required disabled={mutation.isPending}
        onChange={(event) => { update({ [field]: event.target.value }); setValidationError(""); mutation.reset(); }}
        aria-invalid={!!error} aria-describedby={error ? "setup-error" : undefined} />
      {error && <p id="setup-error" className={styles.error} role="alert">{error}</p>}
      <LoginButton type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? (field === "workspace" ? "Saving your setup…" : "Saving…") : buttonLabel}
      </LoginButton>
    </form>
  </SetupStep>;
}
