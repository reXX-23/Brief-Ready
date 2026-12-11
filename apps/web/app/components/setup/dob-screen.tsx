"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useSaveSetupStep } from "../../../features/setup/hooks";
import { profileDraft } from "../../../features/setup/types";
import { LoginButton } from "../shared";
import SetupStep from "./setup-step";
import { useSetup } from "./setup-state";
import styles from "./setup.module.css";

export default function DobScreen() {
  const { data, update } = useSetup();
  const router = useRouter();
  const save = useSaveSetupStep();
  const [validationError, setValidationError] = useState("");
  const error = validationError || save.error?.message;
  const today = new Date().toISOString().slice(0, 10);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (save.isPending) return;
    if (!data.dob || Number.isNaN(new Date(`${data.dob}T00:00:00`).getTime()) || data.dob > today) {
      setValidationError("Enter a valid date of birth that isn’t in the future."); return;
    }
    save.mutate({ dob: data.dob }, {
      onSuccess: (profile) => { update(profileDraft(profile)); router.push("/setup/role"); },
    });
  }

  return <SetupStep title="When’s your birthday?" backHref="/setup/name" busy={save.isPending}>
    <form className={styles.form} onSubmit={submit} aria-busy={save.isPending}>
      <label className={styles.fieldLabel} htmlFor="setup-dob">Date of birth</label>
      <input id="setup-dob" name="dob" type="date" autoComplete="bday" value={data.dob} max={today}
        required disabled={save.isPending} aria-invalid={!!error} aria-describedby={error ? "dob-error" : undefined}
        onChange={(event) => { update({ dob: event.target.value }); setValidationError(""); save.reset(); }} />
      {error && <p id="dob-error" className={styles.error} role="alert">{error}</p>}
      <LoginButton type="submit" disabled={save.isPending}>{save.isPending ? "Saving…" : "Continue"}</LoginButton>
    </form>
  </SetupStep>;
}
