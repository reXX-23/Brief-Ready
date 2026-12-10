"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoginButton } from "../shared";
import SetupStep from "./setup-step";
import { useSetup } from "./setup-state";
import styles from "./setup.module.css";

const roles = ["Freelancer", "Designer", "Developer", "Agency", "Project manager", "Other"];

export default function RoleScreen() {
  const { data, update } = useSetup();
  const [role, setRole] = useState(data.role);
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!roles.includes(role)) return;
    update({ role });
    router.push("/setup/workspace");
  }

  return (
    <SetupStep step={3} title="What’s your role?" description="Choose the option that best describes your work." backHref="/setup/dob">
      <form className={styles.form} onSubmit={submit}>
        <fieldset className={styles.roleFieldset}>
          <legend className={styles.srOnly}>Your role</legend>
          <div className={styles.roles}>
            {roles.map((option) => <label className={styles.roleOption} key={option}><input className={styles.srOnly} type="radio" name="role" value={option} checked={role === option} onChange={() => setRole(option)} required /><span>{option}</span><span className={styles.radioDot} aria-hidden="true" /></label>)}
          </div>
        </fieldset>
        <LoginButton type="submit" disabled={!role}>Continue</LoginButton>
      </form>
    </SetupStep>
  );
}
