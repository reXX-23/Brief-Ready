"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LoginButton } from "../shared";
import SetupStep from "./setup-step";
import { useSetup } from "./setup-state";
import styles from "./setup.module.css";
import { ROLES } from "./role-options";
import RolePills from "./role-pills";

export default function RoleScreen() {
  const { data, update } = useSetup();
  const [role, setRole] = useState(data.role);
  const router = useRouter();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ROLES.some((option) => option.label === role)) return;
    update({ role });
    router.push("/setup/workspace");
  }

  return (
    <SetupStep title="What’s your role?" backHref="/setup/dob">
      <form className={styles.form} onSubmit={submit}>
        <RolePills value={role} onChange={setRole} />
        <LoginButton type="submit" disabled={!role}>Continue</LoginButton>
      </form>
    </SetupStep>
  );
}
