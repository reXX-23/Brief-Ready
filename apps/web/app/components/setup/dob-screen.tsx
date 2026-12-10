"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoginButton } from "../shared";
import SetupStep from "./setup-step";
import { useSetup } from "./setup-state";
import styles from "./setup.module.css";

export default function DobScreen() {
  const { data, update } = useSetup();
  const router = useRouter();
  const [error, setError] = useState("");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dob = String(new FormData(event.currentTarget).get("dob") ?? "");
    const date = new Date(`${dob}T00:00:00`);
    if (!dob || Number.isNaN(date.getTime()) || date > new Date()) { setError("Enter a valid date of birth that isn’t in the future."); return; }
    update({ dob });
    router.push("/setup/role");
  }

  return (
    <SetupStep step={2} title="When’s your birthday?" description="Add your date of birth to your profile." backHref="/setup/name">
      <form className={styles.form} onSubmit={submit}>
        <label className={styles.fieldLabel} htmlFor="setup-dob">Date of birth</label>
        <input id="setup-dob" name="dob" type="date" autoComplete="bday" defaultValue={data.dob} required aria-invalid={!!error} aria-describedby={error ? "dob-error" : undefined} onChange={() => setError("")} />
        {error && <p id="dob-error" className={styles.error} role="alert">{error}</p>}
        <LoginButton type="submit">Continue</LoginButton>
      </form>
    </SetupStep>
  );
}
